---
pageId: "85622785"
title: "3.6.9.3. Notification Templates"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-09-28T04:47:11.552Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/85622785/3.6.9.3.+Notification+Templates"
parentId: "84279297"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.9. Notification"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.9.3. Notification Templates

|  |
| --- |

# Entity: `notification_templates`

# 1\. Entity Name

`notification_templates`

* * *

# 2\. Purpose

The `notification_templates` entity stores the channel-specific and locale-specific content used to render notifications.

It answers:

```text
HOW should this notification be presented
for a particular channel and locale?
```

Examples:

```
USER_INVITATION
    → EMAIL
        → en-IN

USER_WELCOME
    → EMAIL
        → en-IN
    → PUSH
        → en-IN
    → IN_APP
        → en-IN

REPORT_READY
    → EMAIL
        → en-IN
    → PUSH
        → en-IN
    → IN_APP
        → en-IN
```

The relationship is:

```
notification_types
        ↓
Defines WHAT communication exists

notification_type_channels
        ↓
Defines WHICH channels may carry it

notification_templates
        ↓
Defines HOW each channel + locale is rendered
```

Templates are:

```
Database-driven

System-defined in Phase 1

Cross-channel

Localization-ready

Reusable across notification occurrences
```

They are not copied into application source code.

This allows template wording to evolve independently from:

```
Identity

Authorization

Tenant Management

Approval

Reporting

Other business modules
```

while those modules continue to request notifications using stable notification type codes and placeholder values.

* * *

# 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `notification_template_id` | `UNIQUEIDENTIFIER` | — | Yes | No | No | Yes | No | `NEWSEQUENTIALID()` | Internal identifier for the notification template |
| `notification_type_channel_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes | No | No | — | References `notification_type_channels.notification_type_channel_id` |
| `locale` | `NVARCHAR` | 20 | No | No | No | No | No | `en-IN` | Locale for which this template is defined |
| `subject_template` | `NVARCHAR` | 500 | No | No | No | No | Yes | `NULL` | Subject/title template where applicable to the channel |
| `body_template` | `NVARCHAR(MAX)` | — | No | No | No | No | No | — | Main notification body template |
| `short_body_template` | `NVARCHAR` | 1000 | No | No | No | No | Yes | `NULL` | Optional compact content for channels requiring shorter presentation |
| `required_placeholders_json` | `NVARCHAR(MAX)` | — | No | No | No | No | Yes | `NULL` | Channel-template-specific placeholder requirements in addition to the notification-type contract |
| `content_format` | `NVARCHAR` | 20 | No | No | No | No | No | `TEXT` | Defines the content representation used by the template |
| `status` | `NVARCHAR` | 20 | No | No | No | No | No | `ACTIVE` | Lifecycle status of the template |
| `created_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC timestamp when the template was created |
| `created_by` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Actor responsible for creation where applicable |
| `updated_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC timestamp of latest modification |
| `updated_by` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Actor responsible for latest modification where applicable |
| `row_version` | `ROWVERSION` | — | No | No | No | No | No | Auto | Optimistic concurrency token |

`*` `created_by` / `updated_by` may reference Identity `users.user_id` logically or through the platform's standard actor-reference convention.

Templates are system-managed in Phase 1, so seeded records may commonly use:

```
NULL / SYSTEM
```

for actor fields.

* * *

# 4\. Example Records

| Notification Type | Channel | Locale | Subject | Content Format | Status |
| --- | --- | --- | --- | --- | --- |
| `USER_INVITATION` | `EMAIL` | `en-IN` | `You have been invited to {{bankName}}` | `HTML` | `ACTIVE` |
| `USER_WELCOME` | `EMAIL` | `en-IN` | `Welcome to InsightBox` | `HTML` | `ACTIVE` |
| `USER_WELCOME` | `PUSH` | `en-IN` | `Welcome to InsightBox` | `TEXT` | `ACTIVE` |
| `USER_WELCOME` | `IN_APP` | `en-IN` | `Welcome to InsightBox` | `TEXT` | `ACTIVE` |
| `LOGIN_OTP` | `EMAIL` | `en-IN` | `Your login verification code` | `HTML` | `ACTIVE` |
| `PASSWORD_RESET` | `EMAIL` | `en-IN` | `Reset your password` | `HTML` | `ACTIVE` |
| `APPROVAL_REQUESTED` | `EMAIL` | `en-IN` | `Approval required: {{requestType}}` | `HTML` | `ACTIVE` |
| `APPROVAL_REQUESTED` | `PUSH` | `en-IN` | `Approval required` | `TEXT` | `ACTIVE` |
| `APPROVAL_REQUESTED` | `IN_APP` | `en-IN` | `Approval required` | `TEXT` | `ACTIVE` |
| `REPORT_READY` | `EMAIL` | `en-IN` | `{{reportName}} is ready` | `HTML` | `ACTIVE` |
| `REPORT_READY` | `PUSH` | `en-IN` | `Report ready` | `TEXT` | `ACTIVE` |
| `REPORT_READY` | `IN_APP` | `en-IN` | `Report ready` | `TEXT` | `ACTIVE` |

* * *

# 5\. Template Ownership

Templates belong entirely to the Notifications module.

Calling modules should provide:

```
Notification Type

Recipient / Audience

Template Variables

Source Context

Optional Delivery/Scheduling Instructions
```

They should not provide complete rendered notification content for system-defined notification types.

Example:

```
Identity
    ↓
Requests:
USER_INVITATION

Variables:
recipientName = "Rahul"
bankName = "ABC Bank"
inviterName = "Hardik"
invitationUrl = "..."
expiresAt = "..."
```

Notifications then performs:

```
Resolve notification type
        ↓
Resolve applicable channel
        ↓
Resolve locale
        ↓
Resolve template
        ↓
Validate placeholders
        ↓
Render content
        ↓
Create delivery
```

This keeps wording and presentation centralized within Notifications.

* * *

# 6\. Cross-Channel Template Model

Each channel has its own template.

Do not attempt to use one rendered body for every channel.

For example:

```
REPORT_READY
```

may have:

```
EMAIL / en-IN

Subject:
Your {{reportName}} report is ready

Body:
A detailed HTML email
with greeting, report information
and call-to-action
```

while:

```
PUSH / en-IN

Subject:
Report ready

Body:
{{reportName}} is ready to view.
```

and:

```
IN_APP / en-IN

Subject:
Report ready

Body:
Your {{reportName}} report generated at
{{generatedAt}} is now available.
```

The logical event is the same.

The presentation is channel-specific.

* * *

# 7\. Localization

Each:

```
Notification Type
+
Channel
```

may have multiple locale-specific templates.

Example:

```
REPORT_READY + EMAIL
        ↓
en-IN
hi-IN
gu-IN
```

Phase 1 uses:

```
en-IN
```

but the schema supports additional locales without changing the notification type or channel mapping.

* * *

# 8\. Locale Resolution

Template resolution should conceptually follow:

```
Recipient preferred locale
        ↓
Template exists and ACTIVE?
        │
        ├── Yes
        │      ↓
        │   Use requested locale
        │
        └── No
               ↓
          Use English fallback
```

For Phase 1:

```
Fallback Locale = en-IN
```

Example:

```
Recipient Locale:
gu-IN

REPORT_READY / PUSH / gu-IN
    → not available

Fallback:
REPORT_READY / PUSH / en-IN
    → available

Result:
Use en-IN
```

The fallback locale should be runtime configuration rather than hard-coded throughout the codebase.

* * *

# 9\. Subject Template

`subject_template` stores the subject or title where the channel supports one.

Examples:

```
EMAIL
    → Email subject

PUSH
    → Push notification title

IN_APP
    → In-app notification title
```

Example:

```
{{reportName}} is ready
```

renders as:

```
Monthly Performance Report is ready
```

A channel that does not require a separate title may leave:

```
subject_template = NULL
```

* * *

# 10\. Body Template

`body_template` contains the main template content.

Example EMAIL template:

```
<p>Hello {{recipientName}},</p>

<p>
You have been invited to join {{bankName}} on InsightBox.
</p>

<p>
Use the invitation link below to activate your account:
</p>

<p>
{{invitationUrl}}
</p>

<p>
This invitation expires at {{expiresAt}}.
</p>
```

Example PUSH template:

```
{{reportName}} is ready to view.
```

Example IN\_APP template:

```
Your {{reportName}} report generated at {{generatedAt}}
is now available.
```

* * *

# 11\. Short Body Template

`short_body_template` provides an optional compact version of the notification content.

It may be useful for:

```
Push previews

Compact UI surfaces

Future SMS

Future WhatsApp preview use cases
```

It is not mandatory for every template.

Example:

```
body_template:
Your Monthly Performance Report generated at
23 September 2026 10:30 AM is now available.

short_body_template:
Monthly Performance Report is ready.
```

The delivery implementation decides whether the short representation is required.

* * *

# 12\. Required Placeholder Model

`notification_types.required_placeholders_json` defines the common business data contract for the notification type.

Example:

```
REPORT_READY
```

may require:

```json
[
  "recipientName",
  "reportName",
  "generatedAt"
]
```

A particular channel template may require additional presentation-specific placeholders.

Therefore:

```
notification_types.required_placeholders_json
```

defines:

```
Business-level required placeholders
```

while:

```
notification_templates.required_placeholders_json
```

defines:

```
Additional channel/template-specific placeholders
```

* * *

# 13\. Placeholder Validation

Before queueing/rendering, Notifications should validate the complete required placeholder set.

Conceptually:

```
Notification Type Placeholders
        +
Template-Specific Placeholders
        ↓
Required Placeholder Set
        ↓
Compare against supplied variables
        ↓
Complete?
        ├── Yes → Continue
        └── No  → Reject
```

Example:

```
USER_INVITATION requires:

recipientName
bankName
invitationUrl
expiresAt
```

Request provides:

```
recipientName
bankName
expiresAt
```

Missing:

```
invitationUrl
```

Result:

```
Reject notification request
```

The request should not enter asynchronous processing with a deterministically invalid template payload.

* * *

# 14\. Placeholder Rendering

Templates should use one standardized placeholder syntax.

Recommended representation:

```
{{placeholderName}}
```

Examples:

```
{{recipientName}}

{{bankName}}

{{regionName}}

{{branchName}}

{{reportName}}

{{invitationUrl}}
```

Do not allow individual modules to invent different placeholder syntax.

* * *

# 15\. Placeholder Security

Template variables must be treated as untrusted data.

For example:

```
recipientName

bankName

reportName
```

may ultimately originate from user/business data.

Rendering must therefore apply appropriate:

```
Escaping

Encoding

Sanitization
```

based on the content format and delivery channel.

For HTML:

```
Dynamic values must be safely HTML-escaped
```

unless a placeholder is explicitly designed and validated as trusted markup.

Do not allow arbitrary user-supplied HTML to become trusted template content.

* * *

# 16\. Allowed Content Format Values

Initial values:

```
TEXT

HTML
```

### `TEXT`

Used for plain-text channels/content such as:

```
PUSH

IN_APP

Future SMS
```

### `HTML`

Primarily used for:

```
EMAIL
```

where Azure ACS delivers HTML email content.

Future channel requirements may introduce additional formats only when required by an implemented delivery capability.

* * *

# 17\. Channel and Content Format Validation

The Notification module should validate sensible channel/content combinations.

Examples:

```
EMAIL
    → HTML
    → TEXT

PUSH
    → TEXT

IN_APP
    → TEXT

SMS
    → TEXT
```

The schema remains generic, but application validation should prevent unsupported combinations.

* * *

# 18\. Allowed Status Values

```
ACTIVE

INACTIVE
```

## `ACTIVE`

The template may be selected for new notification processing.

## `INACTIVE`

The template remains available for:

```
Historical configuration reference

Audit context

Administrative history
```

but must not be selected for new notification rendering.

Templates should not normally be physically deleted.

* * *

# 19\. Template Resolution

Template resolution requires:

```
notification_type_channel_id
+
locale
+
status = ACTIVE
```

Conceptually:

```
REPORT_READY
        ↓
PUSH
        ↓
gu-IN requested
        ↓
Find ACTIVE gu-IN template
        │
        ├── Found
        │     ↓
        │   Render
        │
        └── Not Found
              ↓
           Find ACTIVE en-IN template
              │
              ├── Found → Render
              │
              └── Not Found → Fail processing
```

There should never be ambiguity between multiple active templates for the same:

```
Notification Type
+
Channel
+
Locale
```

* * *

# 20\. English Fallback

The platform has agreed to use English as the fallback locale.

Therefore:

```
Requested Locale
        ↓
Template unavailable
        ↓
Fallback Locale
        ↓
en-IN
```

If the fallback template is also unavailable:

```
Do not attempt provider delivery
```

The failure should be recorded through the applicable notification/delivery lifecycle.

* * *

# 21\. Template Changes and Existing Notifications

Templates are configuration used for rendering future notification deliveries.

Changing a template should affect:

```
Future rendering
```

but must not rewrite historical delivered content.

For traceability, the actual content used for a delivery should be preserved with the concrete notification/delivery record according to the delivery model we define later.

Example:

```
Monday:
Template = "Your report is ready"

Notification delivered
        ↓
Historical rendered content preserved

Tuesday:
Template changed to
"Your {{reportName}} is now available"

Future notification
        ↓
Uses new template
```

Historical delivery must continue to represent what was actually sent.

* * *

# 22\. Scheduled Notification Behavior

Because scheduled notifications are resolved at send time, the current ACTIVE template should normally be used when actual dispatch occurs.

Example:

```
Monday
    ↓
Notification scheduled for Friday

Wednesday
    ↓
Template updated

Friday
    ↓
Resolve current ACTIVE template
    ↓
Use updated template
```

This is consistent with our decision to resolve:

```
Audience

Channel configuration

Preferences
```

at send time.

If future business requirements require content freezing at scheduling time, that should be introduced explicitly rather than inferred.

* * *

# 23\. In-App Navigation

The template itself should not own authoritative application navigation logic.

In-app notifications require:

```
Structured navigation target
+
Optional generated route/deep-link output
```

That navigation context belongs to the concrete notification rather than the reusable textual template.

Example:

```
Notification Type:
REPORT_READY

Template:
"Your {{reportName}} is ready."

Concrete Notification Target:
resourceType = REPORT
resourceId = R100
action = VIEW
```

Frontend may receive a resolved navigation/deep-link representation based on that structured target.

This avoids embedding entity-specific IDs directly inside reusable template definitions.

* * *

# 24\. Email Template Behavior

EMAIL templates may contain:

```
Subject

HTML Body

Optional Plain-Text/Short Representation

Placeholders
```

Azure ACS remains the Phase 1 email provider.

Provider-specific details such as:

```
ACS Endpoint

Sender Address

Access Credentials

Provider Message ID
```

must not be stored in `notification_templates`.

Templates remain provider-independent.

* * *

# 25\. Push Template Behavior

PUSH templates typically contain:

```
Title

Body

Optional compact body
```

They must not contain:

```
FCM token

Device ID

Firebase credential
```

The same PUSH template may be rendered for one recipient and delivered to multiple active devices.

Example:

```
REPORT_READY / PUSH / en-IN
        ↓
Render once for U100
        ↓
Resolve active push registrations
        ↓
Device A
Device B
Device C
```

Device fan-out is a delivery concern, not a template concern.

* * *

# 26\. In-App Template Behavior

IN\_APP templates typically provide:

```
Title

Body
```

The concrete notification additionally supplies:

```
Navigation Target

Source Context

Recipient

Read State
```

Read lifecycle values such as:

```
UNREAD

READ

ARCHIVED

DISMISSED
```

must not be stored in the template.

They belong to the concrete recipient/delivery lifecycle.

* * *

# 27\. Future SMS and WhatsApp Support

The same entity supports future channels.

Example:

```
APPROVAL_REQUESTED
        ↓
SMS
        ↓
en-IN template
```

or:

```
REPORT_READY
        ↓
WHATSAPP
        ↓
en-IN template
```

Adding those channels does not require a new template table.

The same:

```
notification_templates
```

entity is reused.

Channel-specific provider implementation remains outside the data model.

* * *

# 28\. Tenant Branding and Placeholders

Templates may contain approved placeholders such as:

```
{{bankName}}

{{regionName}}

{{branchName}}
```

Example:

```
Your {{bankName}} report is ready.
```

Notifications should receive or resolve the values required to render those placeholders.

Templates must not contain tenant-specific hard-coded values such as:

```
ABC Bank
```

when the same template is intended for multiple tenants.

Phase 1 does not require full tenant-specific template branding.

* * *

# 29\. Constraints

## Unique Channel + Locale Template

Only one template should exist for a given:

```
notification_type_channel_id
+
locale
```

Recommended constraint:

```
UNIQUE (
    notification_type_channel_id,
    locale
)
```

This prevents ambiguous template resolution.

* * *

## Parent Channel Mapping

`notification_type_channel_id` must reference:

```
notification_type_channels.notification_type_channel_id
```

A template must not exist for a notification/channel combination that the platform does not support.

* * *

## Body Required

```
body_template
```

must not be null.

Every template requires renderable primary content.

* * *

## Controlled Locale

`locale` should follow the platform's selected locale convention.

Examples:

```
en-IN

hi-IN

gu-IN
```

Locale normalization should be consistent throughout Notifications.

* * *

## Controlled Content Format

`content_format` must contain a supported Notification content-format value.

Initial values:

```
TEXT

HTML
```

* * *

## Controlled Status

`status` must contain a supported Notification template status.

Initial values:

```
ACTIVE

INACTIVE
```

* * *

# 30\. Recommended Indexes

## Unique Channel / Locale Index

```
CREATE UNIQUE INDEX UX_notification_templates_channel_locale
ON notification_templates(
    notification_type_channel_id,
    locale
);
```

Purpose:

```
Guarantee deterministic template resolution

Prevent duplicate locale templates
```

* * *

## Active Template Lookup

```
CREATE INDEX IX_notification_templates_channel_status_locale
ON notification_templates(
    notification_type_channel_id,
    status,
    locale
);
```

Purpose:

```
Fast runtime template resolution
```

* * *

## Status Lookup

If required for future configuration/admin screens:

```
CREATE INDEX IX_notification_templates_status
ON notification_templates(status);
```

* * *

# 31\. Relationships

Primary relationship:

```
notification_type_channels
        │
        │ 1:N
        ▼
notification_templates
```

Parent relationship:

```
notification_types
        │
        │ 1:N
        ▼
notification_type_channels
        │
        │ 1:N
        ▼
notification_templates
```

Example:

```
REPORT_READY
   │
   ├── EMAIL
   │      ├── en-IN
   │      ├── hi-IN
   │      └── gu-IN
   │
   ├── PUSH
   │      ├── en-IN
   │      └── hi-IN
   │
   └── IN_APP
          ├── en-IN
          └── hi-IN
```

* * *

# 32\. Notification Processing Relationship

At runtime:

```
notifications
        ↓
notification_type
        ↓
notification_type_channels
        ↓
Selected channel
        ↓
Recipient locale
        ↓
notification_templates
        ↓
Template resolution
        ↓
Placeholder validation
        ↓
Rendering
        ↓
notification_deliveries
```

Templates define reusable content.

They do not represent an actual notification occurrence or delivery.

* * *

# 33\. Identity Boundary

Identity may trigger notifications such as:

```
USER_INVITATION

USER_WELCOME

LOGIN_OTP

PASSWORD_RESET
```

Identity provides the relevant variables.

Example:

```
OTP

Recipient Name

Expiry
```

Notifications owns:

```
Template lookup

Template validation

Rendering

Delivery
```

Identity must not contain duplicate copies of Notification templates.

* * *

# 34\. Authorization Boundary

Authorization may trigger communication such as:

```
ROLE_ASSIGNED

ROLE_REVOKED

PERMISSION_CHANGED
```

Authorization supplies relevant business context.

Notifications owns presentation and delivery.

Authorization must not own email/push/in-app template content.

* * *

# 35\. Provider Independence

Templates must remain provider-independent.

Do not store:

```
Azure ACS Template ID

Firebase Template ID

Provider Credential

Provider Endpoint

Provider Message ID
```

in this entity.

The same logical template should remain usable if the underlying delivery provider changes.

* * *

# 36\. Audit Requirements

Template configuration changes should be auditable.

Examples:

```
Template created

Template activated

Template deactivated

Subject changed

Body changed

Required placeholders changed

Content format changed
```

Audit events should identify:

```
notification_template_id

notification_type

channel

locale

actor

timestamp

change context
```

Operational notification/delivery history remains separate from immutable platform audit history.

* * *

# 37\. Security / Data Classification

`notification_templates` contains:

```
Configuration / Content Metadata
```

It must not contain actual recipient-specific secrets.

Do not persist static template content containing:

```
Real OTP values

Passwords

Invitation tokens

Password-reset tokens

FCM tokens

Provider credentials
```

Correct:

```
Your verification code is {{otp}}
```

Incorrect:

```
Your verification code is 123456
```

The sensitive runtime value is supplied only when rendering the concrete notification.

* * *

# 38\. Developer Guidelines

## 38.1 Do Not Hard-Code Templates in Calling Modules

Avoid:

```
sendEmail({
  subject: 'Your login verification code',
  body: `Your OTP is ${otp}`,
});
```

Prefer:

```
Notification Type:
LOGIN_OTP

Variables:
otp
expiresInMinutes
```

Notifications resolves and renders the template.

* * *

## 38.2 Keep Templates Channel-Specific

Do not assume EMAIL content can simply be reused for PUSH or IN\_APP.

Each channel may have different:

```
Length

Formatting

Title requirements

Rendering capabilities

User experience
```

* * *

## 38.3 Keep Templates Locale-Specific

Do not put multiple languages into one template body.

Use:

```
EMAIL / en-IN

EMAIL / hi-IN

EMAIL / gu-IN
```

as separate template records.

* * *

## 38.4 Always Apply Locale Fallback

If the preferred locale template does not exist:

```
Fallback to configured English locale
```

If the fallback template also does not exist:

```
Fail processing deterministically
```

Do not silently send empty or partially rendered content.

* * *

## 38.5 Validate Placeholders Before Rendering

Every required placeholder must be present before rendering.

Do not produce:

```
Hello {{recipientName}}
```

as actual delivered content because a variable was missing.

* * *

## 38.6 Escape Dynamic Values

Dynamic placeholder values must be encoded/escaped appropriately for:

```
HTML

TEXT

Future channel formats
```

Template rendering must not introduce injection vulnerabilities.

* * *

## 38.7 Do Not Store Runtime Secrets in Templates

Never place:

```
OTP

Invitation Token

Password Reset Token

Provider Credential
```

as static values in template definitions.

Only placeholder names belong in the template.

* * *

## 38.8 Do Not Store Navigation Entity IDs in Templates

Concrete navigation such as:

```
REPORT R100
```

belongs to the notification occurrence.

The reusable template should only define presentation.

* * *

## 38.9 Do Not Hard-Delete Templates

Use:

```
ACTIVE
    ↓
INACTIVE
```

to preserve configuration history and traceability.

* * *

## 38.10 Do Not Duplicate Provider Configuration

Provider-specific configuration belongs to Notification infrastructure/configuration, not templates.

Templates describe content, not transport infrastructure.

* * *

# 39\. Entity Summary

```
Entity:
notification_templates

Purpose:
Stores channel-specific and locale-specific reusable notification content

Store:
SQL

Ownership:
Notifications Module

Parent Entity:
notification_type_channels

System-Defined:
Yes

Database-Driven:
Yes

Admin Configurable:
Not in Phase 1

Future Admin Configurable:
Possible

Channel Specific:
Yes

Locale Specific:
Yes

Provider Specific:
No

Recipient Specific:
No

Supports Localization:
Yes

Fallback Locale:
English / en-IN

Supports Placeholders:
Yes

Supports HTML:
Yes, where applicable

Supports Text:
Yes

Supports Future Channels:
Yes

Contains Runtime Recipient Data:
No

Contains Provider Credentials:
No

Contains Runtime Secrets:
No
```

The key separation is:

```
Notification Type
        ↓
WHAT is being communicated

Notification Type Channel
        ↓
WHICH channel may carry it

Notification Template
        ↓
HOW that channel + locale looks

Notification
        ↓
WHEN/WHY a concrete notification occurred

Recipient
        ↓
WHO receives it

Delivery
        ↓
WHAT was actually delivered
```
