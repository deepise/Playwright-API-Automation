---
pageId: "99483650"
title: "3.7.7. Notification Template Data Seeder"
spaceKey: "MIDAS"
version: 12
lastModified: "2026-12-06T04:29:33.452Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/99483650/3.7.7.+Notification+Template+Data+Seeder"
parentId: "97583105"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.7. Notification Template Data Seeder

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

> **Info**
>
> **Amendment** 2026-12-06

# Approved ACTIVATION\_OTP template

Type: ACTIVATION\_OTP. Channel: EMAIL. Locale: en. Status: ACTIVE. Required variables: otpCode, expiresInMinutes (IB-59; was expiresInSeconds).

Subject: Your InsightBox account activation code

Body: Your InsightBox account activation code is {{otpCode}}. It expires in {{expiresInMinutes}} minutes. Do not share this code. If you did not start this activation, do not use the code and contact your platform administrator through a trusted channel.

Validate required variables before durable acceptance and keep secret-bearing payloads protected/short-lived. Missing type/channel/template is an actionable configuration failure, never log-only delivery success. Provider retries preserve one logical notification obligation.

# Approved DEVICE\_REVOKED template (15 October 2026)

Type: DEVICE\_REVOKED. Channel: EMAIL. Locale: en-IN. Content format: HTML. Status: ACTIVE. `short_body_template`: NULL. Detailed on child page 3.7.7.14.

Subject: A device was removed from your InsightBox account

Approved wording: A recognized device was removed from your InsightBox account on {{revokedAt}}. Sessions associated with that device have been ended. If you did not make this change, reset your password and contact support.

Template rendering contract (`required_placeholders_json`): firstName, revokedAt, recipientEmail, logoUrl, appUrl, supportEmail, appVersion, currentYear, companyAddress. Identity supplies only firstName and revokedAt. The source body is `src/modules/notifications/seed/templates/device-revoked/email/en-IN.html`. It contains no descriptive comments, live secrets or recipient data; Outlook conditional markup is retained, no "view in browser" or help-centre link, and no encryption badge or unsubstantiated encryption claim (the Two-Factor Auth footer badge is retained).

# Approved USER\_REACTIVATED template (Release 1, 28 October 2026)

Type: USER\_REACTIVATED. Channel: EMAIL. Locale: en-IN. Content format: HTML. Status: ACTIVE. `short_body_template`: NULL. Defined by the Release 1 User Management decisions (section 11); there is no child page yet.

Subject: Your InsightBox account is active again

Approved wording: your administrator has reactivated your InsightBox account. Your previous password no longer works; set a new one through the link, which expires in {{linkExpiryHours}} hours and can only be used once.

Template rendering contract (`required_placeholders_json`): recipientFirstName, recipientEmail, resetUrl, linkExpiryHours, logoUrl, supportEmail, appVersion, currentYear, companyAddress. Identity supplies only recipientFirstName, linkExpiryHours and the secret resetUrl; Notifications fills the rest. The source body is `src/modules/notifications/seed/templates/user-reactivated/email/en-IN.html`, on the password-reset layout.

* * *

|  |
| --- |

## 1\. Purpose

The `Notification Template Data Seeder` defines the system-managed notification templates used by the Notifications module.

Unlike previous seeders such as:

```text
roles

permissions

role_permissions

role_assignment_rules

notification_types

notification_type_channels
```

notification templates contain significantly more content because each template may include:

```
EMAIL HTML

PUSH Title / Body

IN_APP Title / Body

Locale-Specific Content

Template-Specific Placeholders

Rendering Rules

Security Requirements
```

For this reason, `3.7.7` acts as the **index and common governance page** for all notification-template seed records.

Each logical notification type is documented on its own child page.

Example:

```
3.7.7. Notification Template Data Seeder
│
├── 3.7.7.1. User Invitation Template
├── 3.7.7.2. User Welcome / Registration Complete Template
├── 3.7.7.3. Login OTP Template
├── 3.7.7.4. Password Changed Template
├── 3.7.7.5. Password Reset Requested Template
├── 3.7.7.6. Approval Requested Template
├── 3.7.7.7. Approval Approved Template
├── 3.7.7.8. Approval Rejected Template
├── 3.7.7.9. Report Ready Template
├── 3.7.7.10. System Maintenance Template
├── 3.7.7.11. Security Alert Template
├── 3.7.7.12. Marketing Campaign Template
└── 3.7.7.13. Broadcast Message Template

3.7.7.14. Device Revoked Template
    └── DEVICE_REVOKED / EMAIL / en-IN

3.7.7.15. Sales Payment Details Template
    └── SALES_PAYMENT_DETAILS / EMAIL / en-IN

3.7.7.16. Target Reassignment Requested Template
    ├── TARGET_REASSIGNMENT_REQUESTED / EMAIL / en-IN
    └── TARGET_REASSIGNMENT_REQUESTED / IN_APP / en-IN
```

All child pages ultimately seed records into the same database entity:

```
notification_templates
```

* * *

## 2\. Relationship to Notification Configuration

The notification-template model follows:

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

A template cannot exist independently of:

```
Notification Type

+

Notification Type Channel
```

For example:

```
USER_INVITATION
        ↓
EMAIL
        ↓
en-IN Template
```

or:

```
USER_WELCOME
        ↓
EMAIL
        ↓
en-IN Template

USER_WELCOME
        ↓
PUSH
        ↓
en-IN Template

USER_WELCOME
        ↓
IN_APP
        ↓
en-IN Template
```

Therefore one child page may create:

```
One notification_templates row
```

or:

```
Multiple notification_templates rows
```

depending on how many channels are supported by the notification type.

* * *

## 3\. Notification Template Table

All child seed pages write to:

```
notification_templates
```

The relevant fields are:

| Field | Purpose |
| --- | --- |
| `notification_template_id` | Internal database identifier |
| `notification_type_channel_id` | Parent notification type/channel mapping |
| `locale` | Locale represented by the template |
| `subject_template` | Email subject, PUSH title, or IN\_APP title where applicable |
| `body_template` | Main template content |
| `short_body_template` | Optional compact content |
| `required_placeholders_json` | Template-specific required placeholder contract |
| `content_format` | `HTML` or `TEXT` |
| `status` | Template lifecycle status |
| `created_at` | Creation timestamp |
| `created_by` | Creating actor where applicable |
| `updated_at` | Latest update timestamp |
| `updated_by` | Updating actor where applicable |
| `row_version` | Optimistic concurrency token |

The template entity is designed specifically for channel-specific and locale-specific presentation. 3.6.9.3. notification\_templates…

* * *

## 4\. Logical Template Identity

A notification template is uniquely identified by:

```
Notification Type
+
Channel
+
Locale
```

Source-level seed identity:

```
notification_type_code
+
channel
+
locale
```

After resolving the parent channel mapping:

```
notification_type_channel_id
+
locale
```

becomes the persisted logical key.

The database should enforce:

```
UNIQUE (
    notification_type_channel_id,
    locale
)
```

This provides deterministic runtime template resolution. 3.6.9.3. notification\_templates…

Example:

```
USER_INVITATION
+
EMAIL
+
en-IN
```

identifies exactly one template.

Likewise:

```
USER_WELCOME
+
PUSH
+
en-IN
```

identifies another independent template.

* * *

## 5\. Phase 1 Locale

Phase 1 templates use:

```
en-IN
```

as the initial locale.

The model remains localization-ready.

Future templates may include:

```
hi-IN
gu-IN
```

without changing:

```
notification_types

or

notification_type_channels
```

Example:

```
REPORT_READY
    ↓
EMAIL
    ├── en-IN
    ├── hi-IN
    └── gu-IN
```

Locale-specific content belongs in `notification_templates`, not separate notification-type codes. 3.6.10.1. Notification Types

* * *

## 6\. Fallback Locale

Phase 1 fallback locale:

```
en-IN
```

Template resolution should conceptually follow:

```
Recipient Preferred Locale
        ↓
ACTIVE Template Exists?
        │
        ├── Yes
        │      ↓
        │   Use Requested Locale
        │
        └── No
               ↓
           Use Fallback Locale
               ↓
              en-IN
```

The fallback locale should come from Notification runtime configuration rather than being duplicated throughout application code. The data model explicitly recommends configurable fallback behavior. 3.6.9.3. notification\_templates…

* * *

## 7\. Content Formats

Initial supported template formats are:

```
HTML
TEXT
```

Recommended usage:

```
EMAIL
    → HTML

PUSH
    → TEXT

IN_APP
    → TEXT
```

This is the Phase 1 convention, not a schema limitation.

The `content_format` field must use supported Notification code constants.

* * *

## 8\. Channel-Specific Templates

Do not reuse one rendered body across all channels.

Each channel should have its own presentation.

Example:

```
REPORT_READY
```

may resolve to:

```
EMAIL / en-IN

Subject:
Your {{reportName}} is ready

Body:
Detailed branded HTML email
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
Your {{reportName}} report is now available.
```

The logical notification event is the same.

The rendering contract is channel-specific. 3.6.9.3. notification\_templates…

* * *

## 9\. Template Ownership

Templates belong entirely to the Notifications module.

Calling modules such as:

```
Identity

Authorization

Reporting

Tenant Management

Approval / Workflow

Other Platform Modules
```

should request notification delivery using:

```
Notification Type

Recipient / Audience

Business Template Variables

Source Context

Optional Delivery / Scheduling Instructions
```

They should not supply:

```
Complete HTML

Push Wording

In-App Wording

Branding Footer

Notification Layout
```

Notifications owns:

```
Template Lookup

Template Validation

Placeholder Resolution

Rendering

Channel-Specific Content

Locale Resolution

Delivery
```

This boundary is explicitly defined in the template data model. 3.6.9.3. notification\_templates…

* * *

## 10\. Placeholder Model

Placeholder ownership is split into two layers.

### Notification-Type Business Contract

Defined in:

```
notification_types.required_placeholders_json
```

This identifies the business variables the calling module must provide.

Example:

```
USER_INVITATION
```

requires:

```
firstName
bankName
invitationUrl
expiresInHours
```

These values come from Identity.

* * *

### Template Rendering Contract

Defined in:

```
notification_templates.required_placeholders_json
```

This represents all placeholders required to successfully render that channel/locale template.

It may include:

```
Business Variables

Recipient Context

Shared Notification Configuration

Rendering-Time Values
```

For example, the `USER_INVITATION / EMAIL / en-IN` template requires:

```
firstName
bankName
invitationUrl
expiresInHours

recipientEmail

logoUrl
supportEmail
helpUrl
companyAddress

appVersion
currentYear
viewInBrowserUrl
```

The template data model explicitly supports template-specific placeholders in addition to the type-level contract. 3.6.9.3. notification\_templates…

* * *

## 11\. Placeholder Ownership Rules

The following ownership model applies across template pages.

### Calling Business Module

Provides business-event values.

Examples:

```
firstName

bankName

invitationUrl

expiresInHours

otpCode

reportName

requestId
```

* * *

### Recipient Context

Resolved by Notifications.

Examples:

```
recipientEmail

recipientUserId

preferredLocale
```

The business module should not duplicate recipient data into the template-variable payload unless the value is genuinely part of the business event.

* * *

### Notification Runtime Configuration

Shared non-secret rendering configuration may provide:

```
logoUrl

supportEmail

helpUrl

companyAddress
```

Recommended configuration mappings:

```
NOTIFICATION_BRAND_LOGO_URL

NOTIFICATION_SUPPORT_EMAIL

NOTIFICATION_HELP_URL

NOTIFICATION_COMPANY_ADDRESS
```

These values belong in Notification Non-Secret Config, not code constants.

* * *

### Runtime / Rendering Context

Derived dynamically:

```
appVersion
    → deployed application/build metadata

currentYear
    → current UTC year at render time

viewInBrowserUrl
    → generated for a concrete notification instance
      where supported
```

These should not be stored as fixed values in template seed definitions.

* * *

## 12\. Shared Branding Configuration

Notification templates should not hard-code environment-specific branding/support values where runtime substitution is practical.

Recommended shared values:

```
NOTIFICATION_BRAND_LOGO_URL

NOTIFICATION_SUPPORT_EMAIL

NOTIFICATION_HELP_URL

NOTIFICATION_COMPANY_ADDRESS
```

Current Phase 1 logo:

```
https://insightbox-mvp.web.app/ib-logo.png
```

The template should store:

```
{{logoUrl}}
```

not:

```
https://insightbox-mvp.web.app/ib-logo.png
```

directly in every HTML record.

This allows branding assets to change without rewriting every template.

* * *

## 13\. Template Security Rules

Templates are configuration/content records.

They must never contain live secrets or recipient-specific values in seeded content.

Do not seed:

```
Actual OTP

Actual Invitation Token

Actual Reset Token

Password

Access Token

Refresh Token

Recipient Email Address

Push Device Token

Provider Credential
```

Use placeholders instead.

Correct:

```
{{otpCode}}

{{invitationUrl}}

{{recipientEmail}}
```

Incorrect:

```
849217

https://app/...token=REAL_SECRET

someone@example.com
```

The data model explicitly treats real token/recipient values as runtime data, not template content. 3.6.9.3. notification\_templates…

* * *

## 14\. HTML Safety

For HTML templates:

```
Dynamic Text
    → HTML encode

Dynamic URLs
    → Validate URL + encode safely for attribute context
```

Examples of text placeholders:

```
firstName
bankName
companyAddress
```

Examples of URL placeholders:

```
invitationUrl
viewInBrowserUrl
logoUrl
helpUrl
```

The renderer must not perform unsafe blind string substitution.

* * *

## 15\. Subject Templates

`subject_template` stores the channel-specific title.

Examples:

```
EMAIL
    → Email Subject

PUSH
    → Push Notification Title

IN_APP
    → In-App Notification Title
```

Example:

```
{{reportName}} is ready
```

The rendered result may be:

```
Monthly Performance Report is ready
```

A channel that does not need a separate title may use:

```
subject_template = NULL
```

This behavior is part of the existing template model. 3.6.9.3. notification\_templates…

* * *

## 16\. Body Templates

`body_template` contains the primary channel content.

For:

```
EMAIL
```

this may be a full responsive HTML document.

For:

```
PUSH
IN_APP
```

this will generally be shorter TEXT content.

All child pages must include the final approved body content or reference the source-controlled template file that will be loaded into `body_template`.

* * *

## 17\. Short Body Templates

`short_body_template` is optional.

It may be useful for:

```
Compact Push Preview

Compact In-App Preview

Future SMS

Future WhatsApp
```

If not required:

```
short_body_template = NULL
```

A child template page should explicitly state whether the field is:

```
NULL
```

or populated.

The data model already defines this field as optional compact channel content. 3.6.9.3. notification\_templates…

* * *

## 18\. Source-Controlled Template Files

For large HTML templates, do not embed hundreds of lines directly inside the TypeScript seeder definition.

Recommended repository structure:

```
src/
└── modules/
    └── notifications/
        └── seed/
            └── templates/
                ├── user-invitation/
                │   └── email/
                │       └── en-IN.html
                │
                ├── user-welcome/
                │   ├── email/
                │   │   └── en-IN.html
                │   ├── push/
                │   │   └── en-IN.txt
                │   └── in-app/
                │       └── en-IN.txt
                │
                └── ...
```

The seed registry stores:

```
Template Identity

Subject

Locale

Content Format

Placeholder Metadata
```

and loads:

```
body_template
```

from the corresponding source-controlled template file.

Runtime template resolution still uses the database.

The repository files are the source-controlled seed source.

* * *

## 19\. Common TypeScript Seed Model

Recommended common structure:

```typescript
interface NotificationTemplateSeed {
  notificationTypeCode: string;
  channel: 'EMAIL' | 'PUSH' | 'IN_APP';

  locale: string;

  subjectTemplate: string | null;

  bodyTemplatePath: string;

  shortBodyTemplate?: string | null;

  requiredPlaceholders: readonly string[];

  contentFormat: 'HTML' | 'TEXT';

  status: 'ACTIVE';
}
```

Example:

```
{
  notificationTypeCode: 'USER_INVITATION',
  channel: 'EMAIL',

  locale: 'en-IN',

  subjectTemplate:
    'Set up your InsightBox account',

  bodyTemplatePath:
    'templates/user-invitation/email/en-IN.html',

  shortBodyTemplate: null,

  requiredPlaceholders: [
    'firstName',
    'bankName',
    'invitationUrl',
    'expiresInHours',
    'recipientEmail',
    'viewInBrowserUrl',
    'logoUrl',
    'supportEmail',
    'helpUrl',
    'appVersion',
    'currentYear',
    'companyAddress',
  ],

  contentFormat: 'HTML',

  status: 'ACTIVE',
}
```

Child pages define their own records using this common model.

* * *

## 20\. Idempotency Key

All Notification Template seeders use:

```
notification_type_code
+
channel
+
locale
```

as the source-level idempotency key.

Conceptually:

```
Resolve notification type
        ↓
Resolve type/channel mapping
        ↓
Find template by:
notification_type_channel_id
+
locale
        ↓
Exists?
    ├── No
    │     → Insert
    │
    └── Yes
          → Reconcile seed-owned fields
```

Generated IDs must not be hard-coded.

* * *

## 21\. Common Seeder Reconciliation Policy

For Phase 1 system-managed templates, the seed source owns:

```
subject_template

body_template

short_body_template

required_placeholders_json

content_format
```

Recommended behavior:

```
notification_type_channel_id
    → resolved parent
    → never silently move existing template

locale
    → logical identity
    → never modify through ordinary reconciliation

subject_template
    → reconcile

body_template
    → reconcile

short_body_template
    → reconcile

required_placeholders_json
    → reconcile

content_format
    → reconcile/enforce

status
    → insert as ACTIVE
    → preserve existing lifecycle state
```

* * *

## 22\. Common Upsert Policy

| Field | On Insert | On Existing Record |
| --- | --- | --- |
| `notification_type_channel_id` | Resolve parent | Do not change |
| `locale` | Set | Do not modify |
| `subject_template` | Set | Reconcile |
| `body_template` | Set | Reconcile |
| `short_body_template` | Set / `NULL` | Reconcile |
| `required_placeholders_json` | Set | Reconcile |
| `content_format` | Set | Reconcile/enforce |
| `status` | `ACTIVE` | Preserve |
| `created_by` | `NULL` | Preserve |
| `updated_by` | `NULL` | System/null according to implementation |

**Seeder lifecycle (reported existing behaviour).** A missing template is inserted ACTIVE. Later runs reconcile content but preserve operational status; an INACTIVE template is not reactivated. Status changes use approved lifecycle operations or an explicitly reviewed migration. Baseline repository references: `notification-template-seeder.ts:385, 407` at `5ff56b1`.

If a template is retired:

```
ACTIVE
    ↓
INACTIVE
```

should be preferred over physical deletion.

* * *

## 23\. Placeholder Extraction Validation

For every source-controlled template file, the seeder/build process should extract placeholders using:

```
{{placeholderName}}
```

Example:

```
{{firstName}}

{{bankName}}

{{invitationUrl}}
```

The extracted set must match:

```
requiredPlaceholders
```

in the seed definition.

Validation should fail if:

```
Template contains placeholder
not declared in seed metadata
```

or:

```
Seed metadata declares placeholder
not used by template
```

unless explicitly documented as intentional.

Compare placeholder sets, not array ordering.

* * *

## 24\. Parent Dependency Validation

Before seeding a template, verify:

```
notification_type
    → EXISTS

notification_type.status
    → ACTIVE

notification_type_channel
    → EXISTS

notification_type_channel.status
    → ACTIVE
```

Example:

```
USER_INVITATION
+
EMAIL
```

must exist before:

```
USER_INVITATION
+
EMAIL
+
en-IN
```

can be seeded.

If the required parent mapping is missing:

```
Fail Seeder
```

Do not create the parent implicitly from the template seeder.

* * *

## 25\. Common Seeder Logic

Conceptually:

```js
for (const seed of SYSTEM_NOTIFICATION_TEMPLATE_SEEDS) {
  const typeChannel =
    await notificationTypeChannelRepository
      .findByTypeCodeAndChannel(
        seed.notificationTypeCode,
        seed.channel,
      );

  if (!typeChannel) {
    throw new Error(
      `Required notification type/channel mapping not found: ` +
      `${seed.notificationTypeCode}/${seed.channel}`,
    );
  }

  const bodyTemplate =
    await templateSourceLoader.load(
      seed.bodyTemplatePath,
    );

  const detectedPlaceholders =
    templatePlaceholderParser.extract([
      seed.subjectTemplate,
      bodyTemplate,
      seed.shortBodyTemplate,
    ]);

  validateTemplatePlaceholders({
    expected:
      seed.requiredPlaceholders,

    detected:
      detectedPlaceholders,
  });

  const existing =
    await notificationTemplateRepository
      .findByChannelAndLocale(
        typeChannel.notificationTypeChannelId,
        seed.locale,
      );

  if (!existing) {
    await notificationTemplateRepository.create({
      notificationTypeChannelId:
        typeChannel.notificationTypeChannelId,

      locale:
        seed.locale,

      subjectTemplate:
        seed.subjectTemplate,

      bodyTemplate,

      shortBodyTemplate:
        seed.shortBodyTemplate ?? null,

      requiredPlaceholdersJson:
        JSON.stringify(
          seed.requiredPlaceholders,
        ),

      contentFormat:
        seed.contentFormat,

      status:
        'ACTIVE',

      createdBy:
        null,

      updatedBy:
        null,
    });

    continue;
  }

  await notificationTemplateRepository
    .updateSeedManagedFields(
      existing.notificationTemplateId,
      {
        subjectTemplate:
          seed.subjectTemplate,

        bodyTemplate,

        shortBodyTemplate:
          seed.shortBodyTemplate ?? null,

        requiredPlaceholdersJson:
          JSON.stringify(
            seed.requiredPlaceholders,
          ),

        contentFormat:
          seed.contentFormat,

        // deliberately NOT:
        // status
      },
    );
}
```

The implementation can vary, but this behavior should remain common across all child template seeders.

* * *

## 26\. Common Validation Rules

Every child template page must validate:

```
Notification Type Exists

Notification Type Is ACTIVE

Type/Channel Mapping Exists

Type/Channel Mapping Is ACTIVE

Locale Is Valid

Content Format Is Valid

Subject Contract Is Valid

Body Is Not Empty

Required Placeholders Are Valid JSON

Template Placeholder Extraction Matches Metadata

No Unresolved Placeholder Remains After Test Render

No Live Secret Exists in Seed Content
```

For EMAIL templates also validate:

```
HTML parses successfully

CTA URLs use approved placeholders

Image URLs use approved placeholders/config

No real recipient data is embedded

No provider credential is embedded
```

* * *

## 27\. Common Logging

Recommended logging format:

```
[Seeder][Notification][Templates] Starting

[Seeder][Notification][Templates]
USER_INVITATION → EMAIL → en-IN → CREATED

[Seeder][Notification][Templates]
USER_WELCOME → EMAIL → en-IN → EXISTS

[Seeder][Notification][Templates]
USER_WELCOME → PUSH → en-IN → UPDATED

...

[Seeder][Notification][Templates] Completed
Created: X
Updated: Y
Existing: Z
Failed: 0
```

If placeholder validation fails:

```
[Seeder][Notification][Templates]
USER_INVITATION → EMAIL → en-IN

ERROR:
Template placeholder mismatch

Expected:
expiresInHours

Detected:
expiresInMinutes

Seeder aborted.
```

Do not log:

```
Rendered Recipient Content

Invitation Token

Reset Token

OTP

Password

Recipient Email Address

Push Token

Provider Credential
```

* * *

## 28\. Seeder Execution Order

Notification templates depend on previously seeded Notification metadata.

Required order:

```
notification_types
        ↓
notification_type_channels
        ↓
notification_templates
```

Within the overall seeding flow:

```
3.7.5. Notification Type Data Seeder
        ↓
3.7.6. Notification Type Channel Data Seeder
        ↓
3.7.7. Notification Template Data Seeder

3.7.7.14. Device Revoked Template
    └── DEVICE_REVOKED / EMAIL / en-IN
```

A template seeder must fail if its required parent type/channel mapping is absent.

* * *

## 29\. Template Index

| Page | Business Name | `notification_type_code` | Channels | Phase 1 Locale | Status |
| --- | --- | --- | --- | --- | --- |
| `3.7.7.1` | User Invitation | `USER_INVITATION` | `EMAIL` | `en-IN` | Finalized |
| `3.7.7.2` | User Welcome / Registration Complete | `USER_WELCOME` | `EMAIL`, `PUSH`, `IN_APP` | `en-IN` | Pending Template Content |
| `3.7.7.3` | Login OTP | `LOGIN_OTP` | `EMAIL` | `en-IN` | Pending Template Content |
| `3.7.7.4` | Password Changed | `PASSWORD_CHANGED` | `EMAIL`, `PUSH`, `IN_APP` | `en-IN` | Pending Template Content |
| `3.7.7.5` | Password Reset Requested | `PASSWORD_RESET` | `EMAIL` | `en-IN` | Pending Template Content |
| Release 1 (no child page) | User Reactivated | `USER_REACTIVATED` | `EMAIL` | `en-IN` | Finalized (approved 2026-10-28); seeded in code |
| `3.7.7.6` | Approval Requested | `APPROVAL_REQUESTED` | `EMAIL`, `PUSH`, `IN_APP` | `en-IN` | Pending Template Content |
| `3.7.7.7` | Approval Approved | `APPROVAL_APPROVED` | `EMAIL`, `PUSH`, `IN_APP` | `en-IN` | Pending Template Content |
| `3.7.7.8` | Approval Rejected | `APPROVAL_REJECTED` | `EMAIL`, `PUSH`, `IN_APP` | `en-IN` | Pending Template Content |
| `3.7.7.9` | Report Ready | `REPORT_READY` | `EMAIL`, `PUSH`, `IN_APP` | `en-IN` | Pending Template Content |
| `3.7.7.10` | System Maintenance | `SYSTEM_MAINTENANCE` | `EMAIL`, `PUSH`, `IN_APP` | `en-IN` | Pending Template Content |
| `3.7.7.11` | Security Alert | `SECURITY_ALERT` | `EMAIL`, `PUSH`, `IN_APP` | `en-IN` | Pending Template Content |
| `3.7.7.12` | Marketing Campaign | `MARKETING_CAMPAIGN` | `EMAIL`, `PUSH`, `IN_APP` | `en-IN` | Pending Template Content |
| `3.7.7.13` | Broadcast Message | `BROADCAST_MESSAGE` | `EMAIL`, `PUSH`, `IN_APP` | `en-IN` | Pending Template Content |
| `3.7.7.14` | Device Revoked [[3.7.7.14. Device Revoked Template]] | `DEVICE_REVOKED` | `EMAIL` | `en-IN` | Finalized design; reported seeded in PR #117 |
| `3.7.7.15` | Sales Payment Details [[3.7.7.15. Sales Payment Details Template]] | `SALES_PAYMENT_DETAILS` | `EMAIL` | `en-IN` | Finalized design; defined in the repository catalogue (My Page, local branch feat/my-page) |
| `3.7.7.16` | Target Reassignment Requested [[3.7.7.16. Target Reassignment Requested Template]] | `TARGET_REASSIGNMENT_REQUESTED` | `EMAIL`, `IN_APP` | `en-IN` | Finalized design; defined in the repository catalogue (My Page, local branch feat/my-page) |

The channels above must remain aligned with:

```
3.7.6. Notification Type Channel Data Seeder
```

Do not create a template for a channel that does not have an active type/channel mapping.

* * *

## 30\. Expected Phase 1 Template Row Count

Based on the currently locked channel mappings, the complete Phase 1 notification-template seed will eventually contain:

```
39 template rows (full Phase 1 matrix target; not a claim all templates are currently seeded)
```

because each active:

```
Notification Type
+
Channel
```

mapping requires an:

```
en-IN
```

fallback template.

Conceptually:

```
36 ACTIVE notification_type_channels
        ↓
36 en-IN notification_templates
```

once all template content is finalized.

At present:

```
Template rows in the code's seed catalogue = 26 (23 before My Page + SALES_PAYMENT_DETAILS / EMAIL + TARGET_REASSIGNMENT_REQUESTED / EMAIL and / IN_APP) (superseded: 33 template rows after STEP_UP_OTP, the matrix target is now 46 mappings)
Full Phase 1 matrix target = 39 rows
Remaining target rows = 13
Deployment and provider verification are separate.
```

The final count must remain aligned with the Notification Type Channel Seeder unless a deliberate exception is documented.

* * *

## 31\. Child Page Structure

Each child page should follow a consistent structure.

Recommended format:

```
1. Template Identity

2. Final Seed Record(s)

3. Purpose

4. Subject / Title

5. Business Placeholders

6. Template-Specific Placeholders

7. Placeholder Ownership

8. Approved Template Content
   - EMAIL HTML
   - PUSH content
   - IN_APP content
   as applicable

9. TypeScript Seed Definition

10. Validation Rules

11. Security Considerations

12. Suggested Seeder Log Output

13. Final Locked Template Record(s)
```

Not every child page will have all three channels.

For example:

```
3.7.7.1 USER_INVITATION
    → EMAIL only
```

while:

```
3.7.7.2 USER_WELCOME
    → EMAIL
    → PUSH
    → IN_APP
```

* * *

## 32\. Change Management

Template content may evolve over time.

Changes such as:

```
Subject Changed

HTML Changed

Wording Changed

Placeholder Added

Placeholder Removed

Content Format Changed
```

must be treated as controlled configuration changes.

The system template seeder may reconcile source-controlled content while preserving:

```
Template Identity

Status Lifecycle

Created Metadata
```

Template changes should also be auditable according to the Notifications data-model requirements. 3.6.9.3. notification\_templates…

* * *

## 33\. Template Lifecycle

Initial status:

```
ACTIVE
```

Supported lifecycle values:

```
ACTIVE
INACTIVE
```

If a template is retired:

```
ACTIVE
    ↓
INACTIVE
```

should normally be preferred over deleting the row.

A child page removed from future source-control seed definitions must not automatically result in physical deletion from the database.

* * *

## 34\. Provider Independence

Notification templates must remain provider-independent.

Do not store:

```
Azure ACS Template ID

Azure ACS Connection String

Firebase Template ID

FCM Server Key

Provider Endpoint

Provider Message ID
```

inside `notification_templates`.

Templates represent presentation content.

Delivery-provider integration remains an infrastructure concern.

The data model explicitly requires this separation. 3.6.9.3. notification\_templates…

* * *

## 35\. Final Locked Rules

```
1. 3.7.7 is the Notification Template index/governance page.

2. Every logical notification type gets its own child page.

3. All child pages seed the same notification_templates table.

4. One logical notification type may create multiple template rows
   when multiple channels are supported.

5. Template identity is:
   notification_type_code + channel + locale.

6. Phase 1 locale is en-IN.

7. EMAIL templates normally use HTML.

8. PUSH / IN_APP templates normally use TEXT.

9. Templates are owned by Notifications.

10. Calling modules supply business variables, not rendered content.

11. notification_types.required_placeholders_json defines the
    business-level caller contract.

12. notification_templates.required_placeholders_json defines the
    complete rendering contract for that channel/template.

13. Shared branding comes from Notification runtime configuration.

14. Recipient-specific values come from recipient context.

15. Render-time values such as currentYear are derived dynamically.

16. Live OTPs, tokens, credentials, recipient data and secrets
    must never be embedded in seed template content.

17. Source-controlled template files are the seed source.

18. Runtime templates are stored in the database.

19. Placeholder extraction must be validated against template metadata.

20. A template cannot be seeded unless its notification type and
    notification type/channel mapping already exist.

21. Existing template status is preserved during ordinary seed reconciliation.

22. Retired templates should normally become INACTIVE rather than
    being physically deleted.

23. All Phase 1 ACTIVE type/channel mappings should eventually have
    an ACTIVE en-IN fallback template.

24. Based on the current channel matrix, the complete Phase 1 target
    is 36 notification_templates rows.

25. USER_INVITATION / EMAIL / en-IN is currently the first finalized
    template record.
```

* * *

**Final Notification Template Documentation Structure**

```
3.7.7. Notification Template Data Seeder
│
├── 3.7.7.1. User Invitation Template
│       └── USER_INVITATION
│           └── EMAIL / en-IN
│
├── 3.7.7.2. User Welcome / Registration Complete Template
│       └── USER_WELCOME
│           ├── EMAIL / en-IN
│           ├── PUSH / en-IN
│           └── IN_APP / en-IN
│
├── 3.7.7.3. Login OTP Template
│       └── LOGIN_OTP
│           └── EMAIL / en-IN
│
├── 3.7.7.4. Password Changed Template
│       └── PASSWORD_CHANGED
│           ├── EMAIL / en-IN
│           ├── PUSH / en-IN
│           └── IN_APP / en-IN
│
├── 3.7.7.5. Password Reset Requested Template
│       └── PASSWORD_RESET
│           └── EMAIL / en-IN
│
├── 3.7.7.6. Approval Requested Template
│       └── APPROVAL_REQUESTED
│           ├── EMAIL / en-IN
│           ├── PUSH / en-IN
│           └── IN_APP / en-IN
│
├── 3.7.7.7. Approval Approved Template
│       └── APPROVAL_APPROVED
│           ├── EMAIL / en-IN
│           ├── PUSH / en-IN
│           └── IN_APP / en-IN
│
├── 3.7.7.8. Approval Rejected Template
│       └── APPROVAL_REJECTED
│           ├── EMAIL / en-IN
│           ├── PUSH / en-IN
│           └── IN_APP / en-IN
│
├── 3.7.7.9. Report Ready Template
│       └── REPORT_READY
│           ├── EMAIL / en-IN
│           ├── PUSH / en-IN
│           └── IN_APP / en-IN
│
├── 3.7.7.10. System Maintenance Template
│       └── SYSTEM_MAINTENANCE
│           ├── EMAIL / en-IN
│           ├── PUSH / en-IN
│           └── IN_APP / en-IN
│
├── 3.7.7.11. Security Alert Template
│       └── SECURITY_ALERT
│           ├── EMAIL / en-IN
│           ├── PUSH / en-IN
│           └── IN_APP / en-IN
│
├── 3.7.7.12. Marketing Campaign Template
│       └── MARKETING_CAMPAIGN
│           ├── EMAIL / en-IN
│           ├── PUSH / en-IN
│           └── IN_APP / en-IN
│
└── 3.7.7.13. Broadcast Message Template
        └── BROADCAST_MESSAGE
            ├── EMAIL / en-IN
            ├── PUSH / en-IN
            └── IN_APP / en-IN

3.7.7.14. Device Revoked Template
    └── DEVICE_REVOKED / EMAIL / en-IN
```

## Approval template pages published — 18 October 2026

3.7.7.6. Approval Requested Template [[3.7.7.6. Approval Requested Template]] · 3.7.7.7. Approval Approved Template [[3.7.7.7. Approval Approved Template]] · 3.7.7.8. Approval Rejected Template [[3.7.7.8. Approval Rejected Template]]

The formerly listed-but-unpublished3.7.7.6–.8 pages now define all three EMAIL/PUSH/IN\_APP en-IN records per existing approval type. This is a nine-template implementation requirement, not a new type/mapping or seeded-code claim. Validate template readiness before enabling the new Approval relay.

## Change note (2026-11-01, My Page)

Added 3.7.7.15 Sales Payment Details and 3.7.7.16 Target Reassignment Requested (numbers 3.7.7.9 to 3.7.7.13 stay reserved for the listed Report Ready, System Maintenance, Security Alert, Marketing Campaign and Broadcast Message pages). The repository's catalogue now holds 26 template rows against the 39-mapping matrix (13 remaining), verified against the seed files; local validation only, deployed seeding unverified. The generic wording of the three approval templates (3.7.7.6 to 3.7.7.8) is recorded on those pages.

## Change note (2026-11-01, My Page C27)

Six further templates, in two new child pages: 3.7.7.17 Target Reassignment Approved Template (TARGET\_REASSIGNMENT\_APPROVED: EMAIL, PUSH, IN\_APP; subject "Reassignment approved: {{bankName}}") and 3.7.7.18 Target Reassignment Rejected Template (TARGET\_REASSIGNMENT\_REJECTED: EMAIL, PUSH, IN\_APP; subject "Reassignment rejected: {{bankName}}"). The matrix grows from 39 to 45 type-channel rows and the seeded templates from 26 to 32 (en-IN; every mapping has a template except the 13 mappings that already had none). The shared 3.7.7.7 and 3.7.7.8 templates keep their prospect wording; the earlier 2026-11-01 change that made them generic is withdrawn. Implemented on local branch feat/my-page; local validation only.

# Approved STEP\_UP\_OTP template (step-up MFA)

note558f2b4a5494panel\_c1

**Status: approved 2026-11-12; built and seeded, merged into batch-2 on 2026-11-13; not deployed (the deploy job runs the seeder).** For 3.5.1.28 Request Step-Up MFA [[3.5.1.28. Request Step-Up MFA API Specification]] and 3.5.1.29 Verify Step-Up MFA [[3.5.1.29. Verify Step-Up MFA API Specification]].

**Status: approved 2026-11-12; built and seeded, merged into batch-2 on 2026-11-13; not deployed (the deploy job runs the seeder).** For [3.5.1.28 Request Step-Up MFA](/wiki/spaces/IB/pages/146210817/3.5.1.28.+Request+Step-Up+MFA+API+Specification) and [3.5.1.29 Verify Step-Up MFA](/wiki/spaces/IB/pages/146243585/3.5.1.29.+Verify+Step-Up+MFA+API+Specification).

Type: STEP\_UP\_OTP. Channel: EMAIL. Locale: en-IN. Status: ACTIVE. Required variables: firstName, otpCode, expiresInMinutes (IB-59; was expiresInSeconds). otpCode is a secret variable (encrypted at rest, masked in the stored rendered copy, purged at final status), as for ACTIVATION\_OTP.

Subject: Your verification code for a sensitive action

Body: Hello {{firstName}}, your verification code is {{otpCode}}. It expires in {{expiresInMinutes}} minutes. Use it to confirm the action you started. If you did not start this action, contact your administrator and do not share this code.

The body carries no comment or boilerplate header: it ships verbatim to the recipient. Validate required variables before durable acceptance and keep secret-bearing payloads protected/short-lived. Missing type/channel/template is an actionable configuration failure, never log-only delivery success. Provider retries preserve one logical notification obligation. The type is defined on 3.7.5 and its EMAIL mapping on 3.7.6.

## Change note (2026-11-12, step-up MFA)

Added the approved STEP\_UP\_OTP EMAIL template. Approved 2026-11-12; built and seeded, merged into batch-2 on 2026-11-13; not deployed.
