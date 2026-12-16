---
pageId: "98107393"
title: "3.7.5. Notification Type Data Seeder"
spaceKey: "MIDAS"
version: 13
lastModified: "2026-12-06T04:30:42.136Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/98107393/3.7.5.+Notification+Type+Data+Seeder"
parentId: "97583105"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.5. Notification Type Data Seeder

**Contract reconciliation —** 2026-10-11

notef2760e89893bpanel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** Adds the notification type `USER_REACTIVATED` and the durable outbox acceptance rule for Reactivate User. See "Release 1 amendment: USER\_REACTIVATED" at the end of this page. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index); not built or seeded.

> **Info**
>
> **Amendment** 2026-12-06

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

# Approved activation notification type

| Type code | Category | Priority | Mandatory | Scheduling / broadcast | Required variables | Status |
| --- | --- | --- | --- | --- | --- | --- |
| ACTIVATION\_OTP | TRANSACTIONAL | HIGH | true | false / false | otpCode, expiresInMinutes (IB-59; was expiresInSeconds) | ACTIVE |

Mandatory EMAIL only; no IN\_APP/PUSH. The destination comes from trusted user state. Provider payload uses the approved protected short-lived OTP delivery contract. Do not persist a plaintext OTP in a generic outbox, audit, logs or tracing. LOGIN\_OTP remains login-specific.

New-device alert uses existing SECURITY\_ALERT with alertType=NEW\_DEVICE\_LOGIN and mandatory EMAIL plus IN\_APP. Other provisional Identity security-alert types are not automatically migrated by this decision.

# Approved device-revoked notification type (approved 15 October 2026; reported implemented in PR #117)

| Type code | Name | Category | Default priority | Max priority | Mandatory | Scheduling / broadcast | Required variables | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DEVICE\_REVOKED | Device Revoked | SYSTEM | HIGH | CRITICAL | true | false / false | firstName, revokedAt | ACTIVE |

- **Channels and priority.** Mandatory EMAIL only; there is no other channel mapping in this release (3.7.6). Identity requests HIGH; CRITICAL is the maximum allowed override, not the default.

- **Request.** Identity requests it through `NotificationClient.create(command, { uow })` inside the device-revocation SQL unit of work. The durable request is **accepted** atomically with the revocation, and provider delivery happens after commit with retry. The idempotency key is `DEVICE_REVOKED:<deviceId>`: at most 200 characters, scoped by the bound source module (3.5.9.0 ND7), with one request per committed device transition.

- **Variables.** `revokedAt` is a string the producer formats explicitly in UTC; it is the event time, not the delivery time. `recipientEmail` and the branding values are filled by Notifications.

- **Content.** No token, raw clientDeviceId, IP address, exact location or device detail.

- **Preferences.** The type is mandatory and its EMAIL mapping is mandatory, so ordinary preferences cannot suppress it. A missing type, channel or template is an actionable configuration failure.

SECURITY\_ALERT is category `SYSTEM` (approved 2026-10-15). The category change is seeded only after the delivery path evaluates CATEGORY preferences against the `notifications.category` snapshot in every running instance.

DEVICE\_REVOKED is owned by the Identity session/device workstream. When introduced it is category `SYSTEM` with a mandatory EMAIL channel; its owner adds it to this seeder and to 3.7.6/3.7.7.

* * *

|  |
| --- |

## 1\. Final Notification Type Seed Data

The `notification_types` seed defines the system-supported logical notification types understood by the Notification module.

A notification type answers:

```text
WHAT kind of notification is this?
```

Examples:

```
LOGIN_OTP
PASSWORD_RESET
USER_INVITATION
REPORT_READY
SECURITY_ALERT
```

A notification type defines business-level behavior such as:

```
Category

Default Priority

Whether the notification is mandatory

Whether scheduling is allowed

Whether broadcast is allowed

Minimum required template variables
```

It does not define:

```
Which channel is used

Which template is used

Who receives the notification

Provider configuration
```

Those responsibilities belong to:

```
notification_type_channels
notification_templates
notification_audiences
notification_recipients
```

### Final Seed Records

| `notification_type_code` | `notification_type_name` | `category` | `default_priority` | `is_mandatory` | `allow_scheduling` | `allow_broadcast` | `required_placeholders_json` | `status` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `USER_INVITATION` | User Invitation | `TRANSACTIONAL` | `HIGH` | `1` | `0` | `0` | `["invitationUrl","expiresInHours"]` | `ACTIVE` |
| `USER_WELCOME` | User Welcome | `TRANSACTIONAL` | `NORMAL` | `0` | `0` | `0` | `[]` | `ACTIVE` |
| `LOGIN_OTP` | Login OTP | `TRANSACTIONAL` | `HIGH` | `1` | `0` | `0` | `["firstName","otpCode","expiresInMinutes"]` (owning contract: 3.7.7.3 Login OTP Template) | `ACTIVE` |
| `ACTIVATION_OTP` | Account Activation OTP | `TRANSACTIONAL` | `HIGH` | `1` | `0` | `0` | `["otpCode","expiresInMinutes"]` (IB-59; was expiresInSeconds) (owning contract: 3.5.1.0 Identity API Contract Decisions and Error Catalogue) | `ACTIVE` |
| `PASSWORD_RESET` | Password Reset | `TRANSACTIONAL` | `HIGH` | `1` | `0` | `0` | `["firstName","resetUrl","expiresInMinutes"]` (owning contract: 3.7.7.5 Password Reset Requested Template) | `ACTIVE` |
| `PASSWORD_CHANGED` | Password Changed | `TRANSACTIONAL` | `HIGH` | `1` | `0` | `0` | `["firstName","changeDate","changeTime"]` (owning contract: 3.7.7.4 Password Changed Template) | `ACTIVE` |
| `APPROVAL_REQUESTED` | Approval Requested | `OPERATIONAL` | `NORMAL` | `0` | `0` | `0` | `["requestId"]` | `ACTIVE` |
| `APPROVAL_APPROVED` | Approval Approved | `OPERATIONAL` | `NORMAL` | `0` | `0` | `0` | `["requestId"]` | `ACTIVE` |
| `APPROVAL_REJECTED` | Approval Rejected | `OPERATIONAL` | `NORMAL` | `0` | `0` | `0` | `["requestId"]` | `ACTIVE` |
| `REPORT_READY` | Report Ready | `OPERATIONAL` | `NORMAL` | `0` | `0` | `0` | `["reportName"]` | `ACTIVE` |
| `SYSTEM_MAINTENANCE` | System Maintenance | `SYSTEM` | `HIGH` | `0` | `1` | `1` | `["maintenanceStart"]` | `ACTIVE` |
| `SECURITY_ALERT` | Security Alert | `SYSTEM` | `HIGH` | `1` | `0` | `0` | `["alertType"]` | `ACTIVE` |
| `MARKETING_CAMPAIGN` | Marketing Campaign | `MARKETING` | `LOW` | `0` | `1` | `1` | `[]` | `ACTIVE` |
| `BROADCAST_MESSAGE` | Broadcast Message | `BROADCAST` | `NORMAL` | `0` | `1` | `1` | `[]` | `ACTIVE` |
| `DEVICE_REVOKED` | Device Revoked | `SYSTEM` | `HIGH` | `1` | `0` | `0` | `["firstName","revokedAt"]` | `ACTIVE` |

Current locked notification-type count:

```
15
```

* * *

### Developer Implementation Guidance

The values in the seed table define Notification business behavior.

They must not be interpreted as provider configuration.

For example:

```
LOGIN_OTP
```

does not mean:

```
Send Email
```

by itself.

The complete resolution is:

```
Notification Type
        ↓
notification_type_channels
        ↓
Applicable Channel
        ↓
notification_templates
        ↓
Template
        ↓
Delivery Processing
```

* * *

### `USER_INVITATION`

Purpose:

```
Notify an invited user that an account invitation
has been created and provide the activation/invitation link.
```

Recommended behavior:

```
category = TRANSACTIONAL
default_priority = HIGH
is_mandatory = true
allow_scheduling = false
allow_broadcast = false
```

Required variables:

```
invitationUrl
expiresInHours
```

Developer rules:

```
Must be generated only from a valid invitation workflow.

Must not expose raw invitation-token values in logs or Audit.

Must not be used as a generic marketing invitation.

Must not be broadcast.
```

Recipient-specific values such as:

```
recipientName
roleName
tenantName
```

may still be supplied where required by the active template, but they are not necessarily universal minimum variables for every template.

* * *

### `USER_WELCOME`

Purpose:

```
Welcome a successfully activated/onboarded user.
```

Recommended behavior:

```
category = TRANSACTIONAL
default_priority = NORMAL
is_mandatory = false
allow_scheduling = false
allow_broadcast = false
```

No universal required placeholder is enforced at the type level:

```
[]
```

Templates may still require:

```
recipientName
tenantName
```

where applicable.

* * *

### `LOGIN_OTP`

Purpose:

```
Deliver the MFA OTP required to complete login.
```

Recommended behavior:

```
category = TRANSACTIONAL
default_priority = HIGH
is_mandatory = true
allow_scheduling = false
allow_broadcast = false
```

Required variables (owning contract: 3.7.7.3 Login OTP Template):

```
firstName
otpCode
expiresInMinutes
```

Developer rules:

```
Must never be scheduled.

Must never be broadcast.

Must not be suppressed through ordinary user preference.

OTP must never be written to application logs.

OTP must never be written to Audit metadata.

OTP validity remains owned by Identity.
```

The Notification module only communicates the value supplied by the trusted Identity workflow.

* * *

### `PASSWORD_RESET`

Purpose:

```
Deliver the secure password-reset action to the user.
```

Recommended behavior:

```
category = TRANSACTIONAL
default_priority = HIGH
is_mandatory = true
allow_scheduling = false
allow_broadcast = false
```

Required variables (owning contract: 3.7.7.5 Password Reset Requested Template):

```
firstName
resetUrl
expiresInMinutes
```

Developer rules:

```
Must never be scheduled.

Must never be broadcast.

Must not be suppressible by user preference.

Reset tokens/URLs must not be logged.

Password-reset validity remains owned by Identity.
```

* * *

### `PASSWORD_CHANGED`

Purpose:

```
Notify the user that their password has been changed.
```

Recommended behavior:

```
category = TRANSACTIONAL
default_priority = HIGH
is_mandatory = true
allow_scheduling = false
allow_broadcast = false
```

The notification is a security notification and should not be disabled through ordinary preference controls.

Required variables (owning contract: 3.7.7.4 Password Changed Template):

```
firstName
changeDate
changeTime
```

* * *

### `APPROVAL_REQUESTED`

Purpose:

```
Notify an eligible approver that an approval request
requires attention.
```

Recommended behavior:

```
category = OPERATIONAL
default_priority = NORMAL
is_mandatory = false
allow_scheduling = false
allow_broadcast = false
```

Required variable:

```
requestId
```

Additional template context may include:

```
requestType
requestedBy
requestSummary
navigationTarget
```

The notification must not itself grant approval authority.

Authorization remains authoritative.

* * *

### `APPROVAL_APPROVED`

Purpose:

```
Notify relevant users that an approval request
was approved.
```

Required minimum variable:

```
requestId
```

Recommended behavior:

```
category = OPERATIONAL
default_priority = NORMAL
is_mandatory = false
allow_scheduling = false
allow_broadcast = false
```

* * *

### `APPROVAL_REJECTED`

Purpose:

```
Notify relevant users that an approval request
was rejected.
```

Required minimum variable:

```
requestId
```

Recommended behavior:

```
category = OPERATIONAL
default_priority = NORMAL
is_mandatory = false
allow_scheduling = false
allow_broadcast = false
```

Do not place unrestricted confidential rejection details into notification variables.

* * *

### `REPORT_READY`

Purpose:

```
Notify a user that a requested/generated report
is available.
```

Recommended behavior:

```
category = OPERATIONAL
default_priority = NORMAL
is_mandatory = false
allow_scheduling = false
allow_broadcast = false
```

Required variable:

```
reportName
```

The notification does not grant access to the report.

When the recipient opens the report, normal:

```
REPORT.READ
+
Scope Validation
```

must still occur.

* * *

### `SYSTEM_MAINTENANCE`

Purpose:

```
Notify users about planned platform/system maintenance.
```

Recommended behavior:

```
category = SYSTEM
default_priority = HIGH
is_mandatory = false
allow_scheduling = true
allow_broadcast = true
```

Required variable:

```
maintenanceStart
```

Optional values may include:

```
maintenanceEnd
affectedServices
maintenanceMessage
```

Scheduling is supported because maintenance notifications are commonly prepared in advance.

Broadcast is supported because the audience may span many users.

* * *

### `SECURITY_ALERT`

Purpose:

```
Notify a user about a security-significant event.
```

Examples:

```
Suspicious Login

Security Configuration Change

Sensitive Account Change

New Device Security Alert
```

Recommended behavior:

```
category = SYSTEM
default_priority = HIGH
is_mandatory = true
allow_scheduling = false
allow_broadcast = false
```

The `SYSTEM` category is seeded only after the delivery path evaluates CATEGORY preferences against the `notifications.category` snapshot in every running instance.

Required variable:

```
alertType
```

Developer rules:

```
Must not be suppressed through ordinary preferences.

Must not contain secrets.

Must not contain raw access/refresh tokens.

Must not contain OTP values unless the notification type
is specifically LOGIN_OTP.
```

* * *

### `MARKETING_CAMPAIGN`

Purpose:

```
Deliver optional marketing/promotional communication.
```

Recommended behavior:

```
category = MARKETING
default_priority = LOW
is_mandatory = false
allow_scheduling = true
allow_broadcast = true
```

Developer rules:

```
Must honor user preferences.

Must never be treated as mandatory.

May be scheduled.

May target broad audiences.

Must not reuse SECURITY notification policy.
```

No universal required placeholder is defined at type level because campaign templates may vary substantially.

* * *

### `BROADCAST_MESSAGE`

Purpose:

```
Send a general platform/bank communication to a broad
authorized audience.
```

Recommended behavior:

```
category = BROADCAST
default_priority = NORMAL
is_mandatory = false
allow_scheduling = true
allow_broadcast = true
```

Examples:

```
General Announcement

Policy Notice

Service Advisory

Platform Information
```

This type must not be used to bypass more specific types such as:

```
LOGIN_OTP
PASSWORD_RESET
SECURITY_ALERT
SYSTEM_MAINTENANCE
```

when one of those types accurately represents the event.

* * *

### Mandatory Notification Meaning

For:

```
is_mandatory = true
```

the notification cannot be entirely suppressed by ordinary user preference.

Current mandatory types:

```
USER_INVITATION
LOGIN_OTP
ACTIVATION_OTP
PASSWORD_RESET
PASSWORD_CHANGED
SECURITY_ALERT
DEVICE_REVOKED
USER_REACTIVATED
SALES_PAYMENT_DETAILS
```

Channel-level mandatory behavior is still separately defined in:

```
notification_type_channels
```

Therefore:

```
Notification Type Mandatory
    ≠
Every Channel Mandatory
```

Example:

```
SECURITY_ALERT
    is_mandatory = true

EMAIL
    is_mandatory = true

PUSH
    is_mandatory = false

IN_APP
    is_mandatory = true
```

may be a valid channel policy.

* * *

### Scheduling Rule

If:

```
allow_scheduling = false
```

the Notification module must reject requests containing a future:

```
scheduled_at
```

for that notification type.

Current schedulable types:

```
SYSTEM_MAINTENANCE
MARKETING_CAMPAIGN
BROADCAST_MESSAGE
```

All Identity/Security transactional notifications are immediate.

* * *

### Broadcast Rule

If:

```
allow_broadcast = false
```

the type must not be used with a broadcast audience such as:

```
ALL_USERS
```

unless a future explicit policy changes that behavior.

Current broadcast-capable types:

```
SYSTEM_MAINTENANCE
MARKETING_CAMPAIGN
BROADCAST_MESSAGE
```

Security and Identity messages remain targeted.

* * *

### Required Placeholder Rule

`required_placeholders_json` defines:

```
Minimum variables that must exist before the notification
can proceed to template rendering.
```

It does not necessarily list every placeholder used by every channel/locale template.

Example:

```
LOGIN_OTP

required_placeholders_json =
[
  "firstName",
  "otpCode",
  "expiresInMinutes"
]
```

(owning contract: 3.7.7.3 Login OTP Template)

If the request does not provide all of them:

```
Reject before provider processing
```

The required placeholders of LOGIN\_OTP, PASSWORD\_RESET and PASSWORD\_CHANGED follow their owning template pages (3.7.7.3 Login OTP Template, 3.7.7.5 Password Reset Requested Template, 3.7.7.4 Password Changed Template).

`bankName` is not used: the message must work for users without a single bank context (internal Sales users, Super Admin, users with several tenant relationships, users with no bank context); no tenant is chosen and no bank name is invented. Identity supplies `firstName` from its user record; a blank or whitespace-only value is sent as `there`, so the greeting renders "Hi there,". Expiry units and validity remain Identity-owned (OTP: 10 minutes, `{{expiresInMinutes}}`; reset link: `IDENTITY_PASSWORD_RESET_TOKEN_TTL_MINUTES`, `{{expiresInMinutes}}`).

Template-specific placeholder validation remains a second layer.

Conceptually:

```
Type Required Variables
        ↓
Validate
        ↓
Resolve Template
        ↓
Template Required Variables
        ↓
Validate
        ↓
Render
```

* * *

## 2\. Columns the Seeder Should Set

For system notification types, explicitly set:

```
notification_type_code
notification_type_name
description
category
default_priority
max_priority
is_mandatory
allow_scheduling
allow_broadcast
required_placeholders_json
status
```

Let the database generate/manage:

```
notification_type_id
created_at
updated_at
row_version
```

For system-seeded notification types:

```
created_by = NULL
updated_by = NULL
```

where those audit columns exist in the finalized entity.

Notification type definitions are platform-owned system metadata.

* * *

## 3\. TypeScript Seed Definition

```
export const SYSTEM_NOTIFICATION_TYPE_SEEDS = [
  {
    notificationTypeCode: 'USER_INVITATION',
    notificationTypeName: 'User Invitation',
    description:
      'Notifies an invited user and provides the account activation/invitation action.',
    category: 'TRANSACTIONAL',
    defaultPriority: 'HIGH',
    maxPriority: 'CRITICAL',
    isMandatory: true,
    allowScheduling: false,
    allowBroadcast: false,
    requiredPlaceholders: [
      'invitationUrl',
      'expiresInHours',
    ],
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'USER_WELCOME',
    notificationTypeName: 'User Welcome',
    description:
      'Welcomes a user after successful onboarding or account activation.',
    category: 'TRANSACTIONAL',
    defaultPriority: 'NORMAL',
    maxPriority: 'NORMAL',
    isMandatory: false,
    allowScheduling: false,
    allowBroadcast: false,
    requiredPlaceholders: [],
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'LOGIN_OTP',
    notificationTypeName: 'Login OTP',
    description:
      'Delivers the one-time password required to complete login MFA.',
    category: 'TRANSACTIONAL',
    defaultPriority: 'HIGH',
    maxPriority: 'CRITICAL',
    isMandatory: true,
    allowScheduling: false,
    allowBroadcast: false,
    // owning contract: 3.7.7.3 Login OTP Template
    requiredPlaceholders: [
      'firstName',
      'otpCode',
      'expiresInMinutes',
    ],
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'ACTIVATION_OTP',
    notificationTypeName: 'Account Activation OTP',
    description:
      'Delivers the one-time password required to activate an invited account.',
    category: 'TRANSACTIONAL',
    defaultPriority: 'HIGH',
    maxPriority: 'CRITICAL',
    isMandatory: true,
    allowScheduling: false,
    allowBroadcast: false,
    // owning contract: 3.5.1.0 Identity API Contract Decisions and Error Catalogue
    requiredPlaceholders: [
      'otpCode',
      'expiresInSeconds',
    ],
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'PASSWORD_RESET',
    notificationTypeName: 'Password Reset',
    description:
      'Delivers the secure password-reset action requested by the user.',
    category: 'TRANSACTIONAL',
    defaultPriority: 'HIGH',
    maxPriority: 'CRITICAL',
    isMandatory: true,
    allowScheduling: false,
    allowBroadcast: false,
    // owning contract: 3.7.7.5 Password Reset Requested Template
    requiredPlaceholders: [
      'firstName',
      'resetUrl',
      'expiresInMinutes',
    ],
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'PASSWORD_CHANGED',
    notificationTypeName: 'Password Changed',
    description:
      'Notifies a user that their account password has been changed.',
    category: 'TRANSACTIONAL',
    defaultPriority: 'HIGH',
    maxPriority: 'HIGH',
    isMandatory: true,
    allowScheduling: false,
    allowBroadcast: false,
    // owning contract: 3.7.7.4 Password Changed Template
    requiredPlaceholders: [
      'firstName',
      'changeDate',
      'changeTime',
    ],
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'APPROVAL_REQUESTED',
    notificationTypeName: 'Approval Requested',
    description:
      'Notifies an eligible approver that a request requires attention.',
    category: 'OPERATIONAL',
    defaultPriority: 'NORMAL',
    maxPriority: 'HIGH',
    isMandatory: false,
    allowScheduling: false,
    allowBroadcast: false,
    requiredPlaceholders: [
      'requestId',
    ],
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'APPROVAL_APPROVED',
    notificationTypeName: 'Approval Approved',
    description:
      'Notifies relevant users that an approval request was approved.',
    category: 'OPERATIONAL',
    defaultPriority: 'NORMAL',
    maxPriority: 'NORMAL',
    isMandatory: false,
    allowScheduling: false,
    allowBroadcast: false,
    requiredPlaceholders: [
      'requestId',
    ],
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'APPROVAL_REJECTED',
    notificationTypeName: 'Approval Rejected',
    description:
      'Notifies relevant users that an approval request was rejected.',
    category: 'OPERATIONAL',
    defaultPriority: 'NORMAL',
    maxPriority: 'NORMAL',
    isMandatory: false,
    allowScheduling: false,
    allowBroadcast: false,
    requiredPlaceholders: [
      'requestId',
    ],
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'REPORT_READY',
    notificationTypeName: 'Report Ready',
    description:
      'Notifies a user that a requested or generated report is available.',
    category: 'OPERATIONAL',
    defaultPriority: 'NORMAL',
    maxPriority: 'NORMAL',
    isMandatory: false,
    allowScheduling: false,
    allowBroadcast: false,
    requiredPlaceholders: [
      'reportName',
    ],
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'SYSTEM_MAINTENANCE',
    notificationTypeName: 'System Maintenance',
    description:
      'Notifies users about planned platform or system maintenance.',
    category: 'SYSTEM',
    defaultPriority: 'HIGH',
    maxPriority: 'HIGH',
    isMandatory: false,
    allowScheduling: true,
    allowBroadcast: true,
    requiredPlaceholders: [
      'maintenanceStart',
    ],
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'SECURITY_ALERT',
    notificationTypeName: 'Security Alert',
    description:
      'Notifies a user about a security-significant event affecting their account or access.',
    // Seeded only after delivery evaluates CATEGORY preferences against the
    // notifications.category snapshot in every running instance.
    category: 'SYSTEM',
    defaultPriority: 'HIGH',
    maxPriority: 'CRITICAL',
    isMandatory: true,
    allowScheduling: false,
    allowBroadcast: false,
    requiredPlaceholders: [
      'alertType',
    ],
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'DEVICE_REVOKED',
    notificationTypeName: 'Device Revoked',
    description:
      'Notifies a user that a recognized device was removed from their account and its sessions were ended.',
    category: 'SYSTEM',
    defaultPriority: 'HIGH',
    maxPriority: 'CRITICAL',
    isMandatory: true,
    allowScheduling: false,
    allowBroadcast: false,
    requiredPlaceholders: [
      'firstName',
      'revokedAt',
    ],
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'MARKETING_CAMPAIGN',
    notificationTypeName: 'Marketing Campaign',
    description:
      'Represents optional marketing or promotional communication.',
    category: 'MARKETING',
    defaultPriority: 'LOW',
    maxPriority: 'LOW',
    isMandatory: false,
    allowScheduling: true,
    allowBroadcast: true,
    requiredPlaceholders: [],
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'BROADCAST_MESSAGE',
    notificationTypeName: 'Broadcast Message',
    description:
      'Represents a general platform or bank communication sent to a broad authorized audience.',
    category: 'BROADCAST',
    defaultPriority: 'NORMAL',
    maxPriority: 'NORMAL',
    isMandatory: false,
    allowScheduling: true,
    allowBroadcast: true,
    requiredPlaceholders: [],
    status: 'ACTIVE',
  },
] as const;
```

**Amendment 2026-12-06 (IB-59).** In the seed above, the ACTIVATION\_OTP entry now reads requiredPlaceholders: \['otpCode', 'expiresInMinutes'\] (was expiresInSeconds). STEP\_UP\_OTP, listed in its own section below, uses \['firstName', 'otpCode', 'expiresInMinutes'\].

The source-controlled structure may use:

```
requiredPlaceholders: []
```

and serialize it into:

```
required_placeholders_json
```

at persistence time.

Do not manually construct JSON strings throughout the seed file.

* * *

## 4\. Idempotency Key

The seeder should use:

```
notification_type_code
```

as the stable lookup key.

Conceptually:

```
Find notification type by notification_type_code
        ↓
Exists?
    ├── No
    │     → Insert
    │
    └── Yes
          → Validate platform-owned fields
          → Reconcile according to seed policy
```

The generated:

```
notification_type_id
```

must not be hard-coded into seed definitions.

Codes such as:

```
LOGIN_OTP
PASSWORD_RESET
SECURITY_ALERT
```

are stable application contracts and should normally be treated as immutable after release.

* * *

## 5\. What the Seeder Should Reconcile

For system notification types, the seeder should treat these as platform-owned:

```
notification_type_name
description
category
default_priority
max_priority
is_mandatory
allow_scheduling
allow_broadcast
required_placeholders_json
```

Be careful with:

```
status
```

Recommended behavior:

```
notification_type_code
    → immutable stable key
    → never modify automatically

notification_type_name
    → reconcile

description
    → reconcile

category
    → reconcile/enforce

default_priority
    → reconcile/enforce

max_priority
    → reconcile/enforce

is_mandatory
    → reconcile/enforce

allow_scheduling
    → reconcile/enforce

allow_broadcast
    → reconcile/enforce

required_placeholders_json
    → reconcile/enforce

status
    → insert as ACTIVE
    → preserve existing lifecycle state
```

Reconciling `notification_types.category` never rewrites `notifications.category`: each notification keeps the category snapshotted at creation, and delivery-time preference evaluation uses that snapshot.

### Why Behavioral Fields Are Reconciled

Fields such as:

```
is_mandatory
allow_scheduling
allow_broadcast
```

define application behavior and security policy.

They should not drift independently between environments.

For example:

```
LOGIN_OTP
allow_scheduling = true
```

would violate the intended security model.

The seeder should correct such configuration drift back to:

```
false
```

for platform-owned system notification types.

### Required Placeholder Reconciliation

If the application release changes:

```
LOGIN_OTP

required placeholders:
["otpCode","expiresInSeconds"]
```

to:

```json
["firstName","otpCode","expiresInMinutes"]
```

(owning contract: 3.7.7.3 Login OTP Template)

the system seed may reconcile this field because it defines the request contract expected by that release.

However, such changes must be reviewed against:

```
Calling Modules

Notification Templates

Backward Compatibility
```

before deployment.

* * *

## 6\. Recommended Upsert Policy

| Field | On Insert | On Existing Record |
| --- | --- | --- |
| `notification_type_code` | Set | Never modify |
| `notification_type_name` | Set | Reconcile |
| `description` | Set | Reconcile |
| `category` | Set | Reconcile/enforce |
| `default_priority` | Set | Reconcile/enforce |
| `is_mandatory` | Set | Reconcile/enforce |
| `allow_scheduling` | Set | Reconcile/enforce |
| `allow_broadcast` | Set | Reconcile/enforce |
| `required_placeholders_json` | Set | Reconcile/enforce |
| `status` | `ACTIVE` | Preserve current value |
| `created_by` | `NULL` | Preserve |
| `updated_by` | `NULL` | Use system/null according to implementation |

**Seeder lifecycle (reported existing behaviour).** Bootstrap inserts a missing required type as ACTIVE. Later runs reconcile only seed-owned behaviour fields and preserve operational status; a retired type is never reactivated. Status changes use approved lifecycle operations or an explicitly reviewed migration. Repository references: `notification-type-seeder.ts:66–76, 295, 311–314` at baseline `5ff56b1`.

Do not physically delete an existing notification type simply because it is removed from a later seed file.

If a released type is retired:

```
ACTIVE
    ↓
INACTIVE
```

should normally be used.

A code rename should be treated as a controlled migration because the type code may already be referenced by:

```
notification_type_channels

notification_templates

notifications

Calling Module Contracts

Tests

Audit / Logs

Monitoring
```

* * *

## 7\. Example Seeder Logic

Conceptually:

```js
for (const seed of SYSTEM_NOTIFICATION_TYPE_SEEDS) {
  const existing =
    await notificationTypeRepository.findByCode(
      seed.notificationTypeCode,
    );

  const requiredPlaceholdersJson =
    safeJsonSerialize(
      seed.requiredPlaceholders,
    );

  if (!existing) {
    await notificationTypeRepository.create({
      notificationTypeCode:
        seed.notificationTypeCode,

      notificationTypeName:
        seed.notificationTypeName,

      description:
        seed.description,

      category:
        seed.category,

      defaultPriority:
        seed.defaultPriority,

      maxPriority:
        seed.maxPriority,

      isMandatory:
        seed.isMandatory,

      allowScheduling:
        seed.allowScheduling,

      allowBroadcast:
        seed.allowBroadcast,

      requiredPlaceholdersJson,

      status:
        seed.status,

      createdBy:
        null,

      updatedBy:
        null,
    });

    continue;
  }

  await notificationTypeRepository.updateSeedManagedFields(
    existing.notificationTypeId,
    {
      notificationTypeName:
        seed.notificationTypeName,

      description:
        seed.description,

      category:
        seed.category,

      defaultPriority:
        seed.defaultPriority,

      maxPriority:
        seed.maxPriority,

      isMandatory:
        seed.isMandatory,

      allowScheduling:
        seed.allowScheduling,

      allowBroadcast:
        seed.allowBroadcast,

      requiredPlaceholdersJson,

      // deliberately NOT:
      // status
    },
  );
}
```

The actual ORM implementation may vary, but this behavior should remain locked.

Do not use:

```
DELETE ALL notification_types
+
INSERT ALL
```

because notification-type IDs may already be referenced by operational and configuration records.

* * *

## 8\. Seeder Validation After Execution

After notification types are seeded, validate:

```
Expected Notification Type Count = 15
```

Verify:

```
Every notification_type_code is unique

Every notification type has a valid category

Every notification type has a valid default priority

Every required_placeholders_json value contains valid JSON

Every fresh seeded type is ACTIVE
```

### Mandatory Types

Verify:

```
USER_INVITATION
    → is_mandatory = true

LOGIN_OTP
    → is_mandatory = true

ACTIVATION_OTP
    → is_mandatory = true

PASSWORD_RESET
    → is_mandatory = true

PASSWORD_CHANGED
    → is_mandatory = true

SECURITY_ALERT
    → is_mandatory = true
```

Verify optional types are not accidentally mandatory:

```
MARKETING_CAMPAIGN
    → false

BROADCAST_MESSAGE
    → false
```

### Scheduling

Verify scheduling is enabled only for:

```
SYSTEM_MAINTENANCE
MARKETING_CAMPAIGN
BROADCAST_MESSAGE
```

Verify security flows are not schedulable:

```
LOGIN_OTP
PASSWORD_RESET
PASSWORD_CHANGED
USER_INVITATION
SECURITY_ALERT
DEVICE_REVOKED
USER_REACTIVATED
```

### Broadcast

Verify broadcast is enabled only for:

```
SYSTEM_MAINTENANCE
MARKETING_CAMPAIGN
BROADCAST_MESSAGE
```

Verify targeted Identity/Security notifications cannot be broadcast.

### Priority

Verify:

```
LOGIN_OTP
PASSWORD_RESET
PASSWORD_CHANGED
SECURITY_ALERT
USER_INVITATION
SYSTEM_MAINTENANCE

→ HIGH
```

Verify:

```
MARKETING_CAMPAIGN
→ LOW
```

### Required Variables

Verify at minimum:

```
USER_INVITATION
    → invitationUrl
    → expiresInHours

LOGIN_OTP
    → firstName
    → otpCode
    → expiresInMinutes

ACTIVATION_OTP
    → otpCode
    → expiresInMinutes

PASSWORD_RESET
    → firstName
    → resetUrl
    → expiresInMinutes

PASSWORD_CHANGED
    → firstName
    → changeDate
    → changeTime

APPROVAL_REQUESTED
    → requestId

APPROVAL_APPROVED
    → requestId

APPROVAL_REJECTED
    → requestId

REPORT_READY
    → reportName

SYSTEM_MAINTENANCE
    → maintenanceStart

SECURITY_ALERT
    → alertType
```

### Security Validation

Verify:

```
LOGIN_OTP
PASSWORD_RESET
SECURITY_ALERT

cannot be:
    scheduled
    broadcast
    preference-suppressed as a whole
```

Also verify the seeder contains no:

```
OTP values

Reset tokens

Invitation tokens

User PII

Provider credentials
```

Only notification metadata belongs in this seed.

* * *

## 9\. Suggested Seeder Log Output

Useful startup/deployment logging:

```
[Seeder][Notification][NotificationTypes] Starting

[Seeder][Notification][NotificationTypes]
USER_INVITATION → EXISTS

[Seeder][Notification][NotificationTypes]
LOGIN_OTP → EXISTS

[Seeder][Notification][NotificationTypes]
PASSWORD_RESET → CREATED

[Seeder][Notification][NotificationTypes]
SECURITY_ALERT → UPDATED

[Seeder][Notification][NotificationTypes]
SYSTEM_MAINTENANCE → CREATED

[Seeder][Notification][NotificationTypes]
MARKETING_CAMPAIGN → EXISTS

...

[Seeder][Notification][NotificationTypes]
Completed
Expected: 13
Created: 4
Updated: 2
Existing: 7
Failed: 0
```

If behavioral drift is found:

```
[Seeder][Notification][NotificationTypes]
LOGIN_OTP

allow_scheduling:
true → false

UPDATED
```

or:

```
[Seeder][Notification][NotificationTypes]
SECURITY_ALERT

is_mandatory:
false → true

UPDATED
```

Do not log:

```
Template bodies

Notification payload data

OTP values

Tokens

User email addresses

Provider credentials
```

Notification type codes and non-sensitive seed metadata are appropriate for deployment diagnostics.

* * *

**Final locked notification type seed set**

```
TRANSACTIONAL
├── USER_INVITATION
├── USER_WELCOME
├── LOGIN_OTP
├── ACTIVATION_OTP
├── PASSWORD_RESET
├── PASSWORD_CHANGED
└── USER_REACTIVATED (Release 1, 2026-10-28)

OPERATIONAL
├── APPROVAL_REQUESTED
├── APPROVAL_APPROVED
├── APPROVAL_REJECTED
└── REPORT_READY

SYSTEM
├── SECURITY_ALERT
├── SYSTEM_MAINTENANCE
└── DEVICE_REVOKED

MARKETING
└── MARKETING_CAMPAIGN

BROADCAST
└── BROADCAST_MESSAGE
```

Mandatory notifications:

```
USER_INVITATION
LOGIN_OTP
ACTIVATION_OTP
PASSWORD_RESET
PASSWORD_CHANGED
SECURITY_ALERT
DEVICE_REVOKED
USER_REACTIVATED
```

Schedulable notifications:

```
SYSTEM_MAINTENANCE
MARKETING_CAMPAIGN
BROADCAST_MESSAGE
```

Broadcast-capable notifications:

```
SYSTEM_MAINTENANCE
MARKETING_CAMPAIGN
BROADCAST_MESSAGE
```

Security-sensitive transactional notifications remain:

```
Immediate
Targeted
Mandatory where applicable
Not broadcast
Not scheduled
```

The central rule is:

```
notification_types
    → WHAT notification exists
      and its business-level behavior

notification_type_channels
    → WHICH channels may carry it

notification_templates
    → HOW each channel/locale renders it
```

The current locked notification-type seed contains:

```
18 notification types (Release 1, 2026-10-28, adds USER_REACTIVATED; My Page, 2026-10-31, adds SALES_PAYMENT_DETAILS and TARGET_REASSIGNMENT_REQUESTED)
```

## Maximum priority seed reconciliation

| Notification type | Maximum priority |
| --- | --- |
| `LOGIN_OTP` | `CRITICAL` |
| `ACTIVATION_OTP` | `CRITICAL` |
| `PASSWORD_RESET` | `CRITICAL` |
| `USER_INVITATION` | `CRITICAL` |
| `SECURITY_ALERT` | `CRITICAL` |
| `DEVICE_REVOKED` | `CRITICAL` — approved 15 October 2026; seeded in PR #117 |
| `USER_REACTIVATED` | `CRITICAL` — Release 1, approved 28 October 2026; not seeded |
| `PASSWORD_CHANGED` | `HIGH` |
| `APPROVAL_REQUESTED` | `HIGH` |
| `SYSTEM_MAINTENANCE` | `HIGH` |
| `USER_WELCOME` | `NORMAL` |
| `APPROVAL_APPROVED` | `NORMAL` |
| `APPROVAL_REJECTED` | `NORMAL` |
| `REPORT_READY` | `NORMAL` |
| `BROADCAST_MESSAGE` | `NORMAL` |
| `MARKETING_CAMPAIGN` | `LOW` |
| `TARGET_REASSIGNMENT_REQUESTED` | `HIGH` |
| `SALES_PAYMENT_DETAILS` | `NORMAL` |

- **Storage.** The cap is stored in `notification_types.max_priority` (`NVARCHAR(20) NULL`). CHECKs

keep it a known priority and never below `default_priority`. The type seeder writes and reconciles it, and defaults are unchanged.

- **Missing cap.** A type with no stored maximum is capped at its own default.

- **Release order.** Apply the follow-up schema migration and reconcile/verify caps for all existing types before enabling enforcing application instances. Verify LOGIN\_OTP, PASSWORD\_RESET and USER\_INVITATION accept CRITICAL. Run seeding during a controlled rollout before traffic is switched; a window that refuses Identity authentication/recovery messages is unacceptable. Unknown custom types with a missing cap still use their own default. ACTIVATION\_OTP remains future metadata until its type/channel/template prerequisites exist.

Include `max_priority` in seed definition, create and update/upsert sets, validation and reconciliation reports. Existing default priorities remain unchanged. Treat ACTIVATION\_OTP as approved future metadata until its seeder, channel and template prerequisites are implemented; publication does not assert it currently exists in the repository. Apply metadata and validate Identity CRITICAL requests before enabling cap enforcement. Avoid rewriting previously applied migrations.

## Release 1 amendment: USER\_REACTIVATED —

Release 1 amendment, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see 3.5.0 API Implementation Status Index. Defined in the repository's seed catalogue; local validation only, GitHub CI and deployment unverified.

### Type

| Property | Value |
| --- | --- |
| notification\_type\_code | `USER_REACTIVATED` |
| Channel | `EMAIL` only (3.7.6) |
| Priority | `CRITICAL` |
| is\_mandatory | 1 (mandatory); not schedulable, not broadcast |
| Template | `USER_REACTIVATED`, `en-IN`, at `src/modules/notifications/seed/templates/user-reactivated/email/en-IN.html` (3.7.7). The template body contains no comments. |
| Variables | `recipientFirstName`, `linkExpiryHours`. Secret variable `resetUrl`, built as `APP_URL` + `/reset-password`. |
| Idempotency key | `USER_REACTIVATION:<passwordResetRequestId>` |
| Requested by | Identity 3.5.1.I3 `reactivate`, for Reactivate User (3.5.3.23) mode `ACTIVE_RESTORE`. Mode `INVITATION_RESTART` uses the existing `USER_INVITATION` type. |

**Seeders.** The type, type-channel and template catalogue entries are additive and need no migration.

### Transactional enqueue and delivery

**Success means durable acceptance, not delivery.** Reactivation succeeds when the email is **durably accepted into the transactional notification outbox**, in the lifecycle transaction. That outbox is the `NotificationClient.create(cmd, { uow })` row. Delivery is not required.

| Situation | Effect |
| --- | --- |
| Notifications disabled (`NOTIFICATION_ENABLED=false`, 6003), the enqueue refused (6004), or the outbox unavailable | The whole transaction rolls back. The answer is `503/3027`, with the refusal event `NOTIFICATION_UNAVAILABLE` (FAILED) published after rollback. |
| Enqueue accepted, transaction committed | Dispatch is woken after commit. A provider outage is handled by Notifications' documented delivery retry policy (retries, then dead letter). The reactivation stands. The response reports `deliveryStatus: "QUEUED"`, meaning durably accepted, not delivered. |
| Delivery ultimately fails | The user uses Forgot password (`ACTIVE_RESTORE`), or the actor uses Resend Invitation (`INVITATION_RESTART`). |

**No external call in the transaction.** No email provider or other external system is called while the lifecycle transaction or its locks are held. Tokens and links never appear in a response, log or audit record. An idempotent replay of Reactivate User enqueues nothing.

## My Page: SALES\_PAYMENT\_DETAILS and TARGET\_REASSIGNMENT\_REQUESTED

PO-approved 2026-10-31 and 2026-11-01 (docs/decisions/2026-10-31-my-page.md M14 and C18; ADR-0064). Defined in the repository's seed catalogue on local branch feat/my-page; local validation only, GitHub CI and deployment unverified. The seeder changes are additive; the one schema change is the new column `notification_types.allows_external_recipients BIT NOT NULL DEFAULT 0` (migration `20261031100000_notifications_external_recipients`), seed-owned, `false` unless a type sets it.

| Property | `SALES_PAYMENT_DETAILS` | `TARGET_REASSIGNMENT_REQUESTED` |
| --- | --- | --- |
| Name / purpose | Sales Payment Details: emails the organisation payment details to a bank contact who is not a platform user | Target Reassignment Requested: tells a reviewer that an Executive has asked for a target to be reassigned and needs a decision |
| Category | TRANSACTIONAL | OPERATIONAL |
| Default / maximum priority | NORMAL / NORMAL | NORMAL / HIGH |
| is\_mandatory | 1 (its recipient has no preferences) | 0 |
| Schedulable / broadcast | No / No | No / No |
| allows\_external\_recipients | 1 (the first flagged type) | 0 |
| Channels (3.7.6) | EMAIL only (mandatory, default) | EMAIL and IN\_APP (optional, default) |
| Required variables | contactName, bankName, referenceCode, legalName, beneficiaryName, orgBankName, branch, accountNumber, ifscCode, accountType, cin, gstin, pan, registeredAddress, billingContactName, billingEmail, billingPhone, senderName, senderPosition | requesterName, requesterPosition, proposedName, proposedPosition, reason, bankName, bankLocation, targetName, stageLabel, dueDate, priorityLabel, requestedAt, requestReference |
| Requested by | Sales CRM, Send Payment Details (3.5.11.23); key sales-payment:<targetId>:<recipient>:<sequence> | Approvals' relay, in place of APPROVAL\_REQUESTED, for the REQUESTED effect of a TARGET\_REASSIGNMENT request |
| Template page | 3.7.7.15 | 3.7.7.16 |

Catalogue counts after My Page: 18 notification types (3.7.5), 39 type-channel mappings (3.7.6) and 26 templates (3.7.7).

## Change note (2026-11-01, My Page)

Added the two My Page types, the allows\_external\_recipients flag and the corrected counts (18 types; mandatory list and maximum-priority table extended). The Release 1 USER\_REACTIVATED status line no longer says "not built or seeded", because the repository's catalogue defines it.

## Change note (2026-11-01, My Page C27)

Two further types, TARGET\_REASSIGNMENT\_APPROVED (Target Reassignment Approved) and TARGET\_REASSIGNMENT\_REJECTED (Target Reassignment Rejected), both OPERATIONAL, default and maximum priority NORMAL, not mandatory, not schedulable, not broadcastable, allows\_external\_recipients 0, requested by APPROVALS. Required placeholders: TARGET\_REASSIGNMENT\_APPROVED bankName, proposedName, requestReference; TARGET\_REASSIGNMENT\_REJECTED bankName, requestReference. They carry the requester's outcome of a reassignment request so the shared APPROVAL\_APPROVED and APPROVAL\_REJECTED types keep serving prospect approvals. The seeded catalogue is now 20 types (the earlier count of 18 above is superseded). Implemented on local branch feat/my-page; local validation only.

# Approved STEP\_UP\_OTP notification type (step-up MFA)

notecb201a911674panel\_c1

**Status: approved 2026-11-12; built and seeded, merged into batch-2 on 2026-11-13; not deployed (the deploy job runs the seeder).** Adds the notification type `STEP_UP_OTP` for 3.5.1.28 Request Step-Up MFA [[3.5.1.28. Request Step-Up MFA API Specification]] and 3.5.1.29 Verify Step-Up MFA [[3.5.1.29. Verify Step-Up MFA API Specification]].

**Status: approved 2026-11-12; built and seeded, merged into batch-2 on 2026-11-13; not deployed (the deploy job runs the seeder).** Adds the notification type `STEP_UP_OTP` for [3.5.1.28 Request Step-Up MFA](/wiki/spaces/IB/pages/146210817/3.5.1.28.+Request+Step-Up+MFA+API+Specification) and [3.5.1.29 Verify Step-Up MFA](/wiki/spaces/IB/pages/146243585/3.5.1.29.+Verify+Step-Up+MFA+API+Specification).

| Type code | Name | Category | Default priority | Max priority | Mandatory | Scheduling / broadcast | Required variables | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `STEP_UP_OTP` | Step-Up Verification OTP | `TRANSACTIONAL` | `HIGH` | `CRITICAL` | `true` | false / false | `["firstName","otpCode","expiresInMinutes"]` (IB-59; was expiresInSeconds) (owning contracts: 3.5.1.28 and 3.5.1.29) | `ACTIVE` |

- **Description.** Delivers the one-time password that confirms a sensitive action (step-up MFA).

- **Request.** Identity requests it through Notifications when a step-up MFA challenge with purpose SENSITIVE\_OPERATION is created. LOGIN\_OTP and ACTIVATION\_OTP are never repurposed for it (same precedent as ACTIVATION\_OTP).

- **Channels.** Mandatory EMAIL only; no IN\_APP/PUSH mapping (3.7.6). The destination comes from trusted user state.

- **Secret variable.** `otpCode` is a secret variable: encrypted at rest, masked in the stored rendered copy and purged at the notification's final status, exactly like ACTIVATION\_OTP. Do not persist a plaintext OTP in a generic outbox, audit, logs or tracing.

- **Mandatory list.** STEP\_UP\_OTP joins the mandatory types (USER\_INVITATION, LOGIN\_OTP, ACTIVATION\_OTP, PASSWORD\_RESET, PASSWORD\_CHANGED, SECURITY\_ALERT, DEVICE\_REVOKED, USER\_REACTIVATED, SALES\_PAYMENT\_DETAILS); it is not schedulable and not broadcastable, and the TRANSACTIONAL group of the locked seed set gains STEP\_UP\_OTP.

- **Template.** 3.7.7 (Approved STEP\_UP\_OTP template).

Catalogue count as seeded (merged into batch-2 on 2026-11-13): 21 notification types (the count of 20 in the My Page C27 change note above plus STEP\_UP\_OTP).

## Change note (2026-11-12, step-up MFA)

Added the approved type STEP\_UP\_OTP. Approved 2026-11-12; built and seeded, merged into batch-2 on 2026-11-13; not deployed.
