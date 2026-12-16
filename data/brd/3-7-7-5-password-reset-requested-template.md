---
pageId: "101482498"
title: "3.7.7.5. Password Reset Requested Template"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-16T02:04:41.184Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/101482498/3.7.7.5.+Password+Reset+Requested+Template"
parentId: "99483650"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap","3.7.7. Notification Template Data Seeder"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.7.5. Password Reset Requested Template

|  |
| --- |

> **Info**
>
> **Bank-neutral contract (2026-10-15).** `bankName` is not used by this template. Password reset messages must work for users without a single bank context: internal Sales users, Super Admin, users with several tenant relationships, and users with no bank. No tenant is chosen and no bank name is invented. Identity supplies `firstName` from its user record; a blank value is sent as `there`. Identity owns the reset-link validity and its units.

## 1\. Template Identity

| Property | Value |
| --- | --- |
| Notification Type | `PASSWORD_RESET` |
| Business Name | Password Reset Requested |
| Channel | `EMAIL` |
| Locale | `en-IN` |
| Subject | `Reset your InsightBox password` |
| Content Format | `HTML` |
| Status | `ACTIVE` |
| Mandatory Notification | Yes |
| Mandatory Channel | Yes — `EMAIL` |
| Schedulable | No |
| Broadcast | No |

This template is used when a user requests a password reset and Identity creates a valid, time-bound, one-time password-reset request.

The notification communicates:

```text
A password reset was requested.

The user can use the secure reset URL to choose a new password.

The reset URL expires after a configured period.

The reset URL is single-use.

If the user did not request the reset, no password change occurs
unless the reset link is used successfully.
```

The supplied HTML already follows this model. It presents a `Reset Password` CTA using `{{resetUrl}}`, shows the reset-link validity through `{{expiresInMinutes}}`, and provides the same URL as a fallback link.

The parent configuration must already exist:

```text
3.7.5. Notification Type Data Seeder

PASSWORD_RESET
        ↓

3.7.6. Notification Type Channel Data Seeder

PASSWORD_RESET + EMAIL
        ↓

3.7.7.5. Password Reset Requested Template

PASSWORD_RESET + EMAIL + en-IN
```

* * *

## 2\. Final Seed Record

| `notification_type_code` | `channel` | `locale` | `subject_template` | `content_format` | `status` |
| --- | --- | --- | --- | --- | --- |
| `PASSWORD_RESET` | `EMAIL` | `en-IN` | `Reset your InsightBox password` | `HTML` | `ACTIVE` |

This creates one row in:

```text
notification_templates
```

for:

```text
PASSWORD_RESET
+
EMAIL
+
en-IN
```

The logical persisted identity remains:

```text
notification_type_channel_id
+
locale
```

* * *

## 3\. Purpose

The purpose of this template is to deliver a secure password-reset action after the password-reset request workflow has accepted the request and created a valid reset record.

Identity owns:

```text
Password Reset Request Creation

Reset Token Generation

Reset Token Hashing / Secure Storage

Reset Token Expiry

Reset Token One-Time Use

Reset Token Validation

Password Policy

Password History Validation

Final Password Update
```

Notifications owns:

```text
EMAIL Template Resolution

Template Rendering

Branding / Shared Rendering Context

EMAIL Delivery
```

The notification itself does not:

```text
Reset the password

Validate the reset token

Determine reset-token validity

Authenticate the user

Change credentials
```

Conceptually:

```text
Identity
    → Accepts Password Reset Request
    → Creates Password Reset Record
    → Generates Secure Reset Token
    → Calculates Reset Expiry
    → Constructs Reset URL
    → Requests PASSWORD_RESET Notification

Notifications
    → Resolves PASSWORD_RESET
    → Resolves EMAIL
    → Resolves en-IN Template
    → Enriches Rendering Context
    → Renders HTML
    → Sends EMAIL
```

* * *

## 4\. Subject / Title

### EMAIL Subject

Final subject:

```text
Reset your InsightBox password
```

The HTML document already contains:

```html
<title>Reset Your InsightBox Password</title>
```

The visible EMAIL hierarchy is:

```text
Hero:
Password Reset Request

Heading:
Reset Your Password
```

Therefore:

```text
EMAIL Subject
    → Reset your InsightBox password

HTML <title>
    → Reset Your InsightBox Password

Hero Label
    → Password Reset Request

Visible H1
    → Reset Your Password
```

is consistent.

* * *

## 5\. Reset Link Validity

The supplied template uses:

```text
{{expiresInMinutes}}
```

to communicate password-reset link validity.

It appears in:

```text
EMAIL Preheader

Visible Expiry Message
```

The template currently says:

```text
Reset your InsightBox password —
this link expires in {{expiresInMinutes}} minutes.
```

and:

```text
This link expires in {{expiresInMinutes}} minutes
and can only be used once.
```

The actual value must originate from Identity's password-reset expiry configuration.

Do not hard-code a reset validity value into:

```text
HTML

Notification Code Constants

Notification Runtime Config
```

Identity remains the source of truth.

Expiry units and validity are owned by Identity. The reset link's lifetime is `IDENTITY_PASSWORD_RESET_TOKEN_TTL_MINUTES`, rendered through `{{expiresInMinutes}}`. The template's unit wording never changes the token lifetime.

Conceptually:

```text
Identity Password Reset Expiry Policy
        ↓
Password Reset Record expires_at
        ↓
expiresInMinutes
        ↓
Notifications renders the same validity
```

This keeps:

```text
API Behavior

Database Expiry

Notification Content
```

aligned.

* * *

## 6\. Business Placeholders

The `PASSWORD_RESET` notification-type business contract should require:

```text
firstName

resetUrl

expiresInMinutes
```

Recommended:

```json
[
  "firstName",
  "resetUrl",
  "expiresInMinutes"
]
```

for:

```text
PASSWORD_RESET.required_placeholders_json
```

in:

```text
3.7.5. Notification Type Data Seeder
```

This replaces the earlier draft contract that used:

```text
resetUrl
expiresAt
```

* * *

### `firstName`

Purpose:

Identity supplies `firstName` from its trusted user record (`users.first_name`, NOT NULL, `NVARCHAR(100)`, trimmed on write). Identity is its only supplier; Notifications never derives it. The stored value can't be blank under the current schema. If a blank or whitespace-only value is ever supplied, Identity sends the bank-neutral fallback `there`, so the greeting renders "Hi there,". The notification is never rejected because of a missing greeting.

```text
Personalize the password-reset request message.
```

The supplied HTML uses:

```text
Hi {{firstName}}
```

in the main body.

* * *

* * *

### `resetUrl`

Purpose:

```text
Secure password-reset URL constructed by Identity.
```

It is used in:

```text
Primary CTA

Fallback Plain URL
```

The supplied HTML uses the same `{{resetUrl}}` in both locations.

Identity owns:

```text
Reset Token

Reset URL Construction

Reset Token Validity

Reset Token Consumption
```

Notifications treats `resetUrl` as an opaque sensitive runtime value.

* * *

### `expiresInMinutes`

Purpose:

```text
Human-readable reset-link validity period.
```

The value must come from the same Identity policy that calculates:

```text
password_reset_requests.expires_at
```

Notifications must not calculate its own independent duration. Identity owns the validity (`IDENTITY_PASSWORD_RESET_TOKEN_TTL_MINUTES`) and its unit (minutes).

* * *

## 7\. Template-Specific Placeholders

The final EMAIL template requires:

```text
firstName
recipientEmail
resetUrl
expiresInMinutes
viewInBrowserUrl
logoUrl
supportEmail
helpUrl
appVersion
currentYear
companyAddress
```

Recommended:

```json
[
  "firstName",
  "recipientEmail",
  "resetUrl",
  "expiresInMinutes",
  "viewInBrowserUrl",
  "logoUrl",
  "supportEmail",
  "helpUrl",
  "appVersion",
  "currentYear",
  "companyAddress"
]
```

The supplied HTML uses:

- `{{viewInBrowserUrl}}` for the browser-view link.

- `{{logoUrl}}` for InsightBox branding.

- `{{firstName}}` and `{{recipientEmail}}` in the reset explanation.

- `{{resetUrl}}` for both reset action paths.

- `{{supportEmail}}` in the security warning and footer.

- `{{helpUrl}}` in the footer.

- `{{appVersion}}`, `{{currentYear}}` and `{{companyAddress}}` in the footer.

* * *

## 8\. Placeholder Ownership

### Identity / Business Context

Identity supplies:

```text
firstName
resetUrl
expiresInMinutes
```

Identity owns:

```text
Reset Request Lifecycle

Reset Token

Reset Expiry

Reset URL

One-Time Use
```

* * *

### Recipient Context

Notifications resolves:

```text
recipientEmail
```

from recipient/delivery context.

Identity does not need to duplicate:

```text
recipientEmail
```

in the business variable payload purely because the EMAIL displays it.

* * *

### Notification Runtime Configuration

Notifications resolves:

```text
logoUrl
helpUrl
supportEmail
companyAddress
```

Recommended mappings:

```text
logoUrl
    ← NOTIFICATION_BRAND_LOGO_URL

helpUrl
    ← NOTIFICATION_HELP_URL

supportEmail
    ← NOTIFICATION_SUPPORT_EMAIL

companyAddress
    ← NOTIFICATION_COMPANY_ADDRESS
```

These belong in:

```text
3.3.10.2. Notification Non-Secret Config
```

* * *

### Runtime / Rendering Context

Notifications derives:

```text
viewInBrowserUrl
appVersion
currentYear
```

Recommended sources:

```text
viewInBrowserUrl
    → generated for the concrete notification instance
      where View-in-Browser is supported

appVersion
    → deployed application/build metadata

currentYear
    → current UTC year during rendering
```

* * *

### Complete Resolution

```text
Identity Business Context
├── firstName
├── resetUrl
└── expiresInMinutes

Recipient Context
└── recipientEmail

Notification Runtime Config
├── logoUrl
├── helpUrl
├── supportEmail
└── companyAddress

Runtime / Rendering Context
├── viewInBrowserUrl
├── appVersion
└── currentYear
        ↓
Complete EMAIL Template Context
        ↓
Validate
        ↓
Render
```

* * *

## 9\. Approved Template Content

### Source-Controlled Template Path

Recommended:

```text
src/
└── modules/
    └── notifications/
        └── seed/
            └── templates/
                └── password-reset/
                    └── email/
                        └── en-IN.html
```

The following raw HTML is the final approved EMAIL seed source.

```html
<!doctype html>
<html
  lang="en"
  xmlns="http://www.w3.org/1999/xhtml"
  xmlns:v="urn:schemas-microsoft-com:vml"
  xmlns:o="urn:schemas-microsoft-com:office:office"
>
  <head>
    <meta charset="UTF-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1.0"
    />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />

    <title>Reset Your InsightBox Password</title>

    <!--[if mso]>
      <noscript>
        <xml>
          <o:OfficeDocumentSettings>
            <o:PixelsPerInch>96</o:PixelsPerInch>
          </o:OfficeDocumentSettings>
        </xml>
      </noscript>

      <style>
        table,
        td,
        div,
        h1,
        p {
          font-family: Arial, Helvetica, sans-serif !important;
        }
      </style>
    <![endif]-->

    <style>
      @media screen and (max-width: 600px) {
        .ib-container {
          width: 100% !important;
        }

        .ib-px {
          padding-left: 20px !important;
          padding-right: 20px !important;
        }

        .ib-hero-px {
          padding: 30px 24px 26px 24px !important;
        }

        .ib-card-px {
          padding: 36px 24px 32px 24px !important;
        }

        .ib-footer-px {
          padding: 26px 24px 28px 24px !important;
        }

        .ib-h1 {
          font-size: 21px !important;
        }

        .ib-btn {
          display: block !important;
          width: 100% !important;
          box-sizing: border-box !important;
        }
      }

      a {
        text-decoration: none;
      }
    </style>
  </head>

  <body
    style="
      margin: 0;
      padding: 0;
      background-color: #e9edf5;
      -webkit-text-size-adjust: 100%;
      -ms-text-size-adjust: 100%;
    "
  >
    <!-- Preheader -->
    <div
      style="
        display: none;
        max-height: 0;
        max-width: 0;
        overflow: hidden;
        opacity: 0;
        font-size: 1px;
        line-height: 1px;
        color: #e9edf5;
        mso-hide: all;
      "
    >
      Reset your InsightBox password — this link expires in
      {{expiresInMinutes}} minutes. Didn't request this? You can ignore
      this email.
      &#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;
    </div>

    <table
      role="presentation"
      width="100%"
      cellpadding="0"
      cellspacing="0"
      border="0"
      style="background-color: #e9edf5"
    >
      <tr>
        <td align="center" style="padding: 36px 16px">
          <table
            role="presentation"
            class="ib-container"
            width="600"
            cellpadding="0"
            cellspacing="0"
            border="0"
            style="width: 600px; max-width: 600px"
          >
            <!-- View in browser -->
            <tr>
              <td
                class="ib-px"
                align="right"
                style="
                  padding: 0 6px 14px 6px;
                  font-family: Arial, Helvetica, sans-serif;
                  font-size: 12px;
                "
              >
                <a
                  href="{{viewInBrowserUrl}}"
                  style="
                    color: #6b7280;
                    text-decoration: underline;
                  "
                >
                  View in browser
                </a>
              </td>
            </tr>

            <tr>
              <td
                style="
                  box-shadow: 0 16px 40px rgba(11, 30, 66, 0.16);
                "
              >
                <table
                  role="presentation"
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                  style="
                    border-collapse: separate;
                    border-radius: 20px;
                    overflow: hidden;
                  "
                >
                  <!-- Hero -->
                  <tr>
                    <td
                      class="ib-hero-px"
                      align="center"
                      style="
                        background-color: #0b1e42;
                        padding: 36px 40px 30px 40px;
                        border-radius: 20px 20px 0 0;
                      "
                    >
                      <table
                        role="presentation"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                        style="
                          background-color: #ffffff;
                          border-radius: 10px;
                        "
                      >
                        <tr>
                          <td style="padding: 10px 20px">
                            <img
                              src="{{logoUrl}}"
                              width="140"
                              height="36"
                              alt="InsightBox"
                              style="
                                display: block;
                                border: 0;
                                outline: none;
                                width: 140px;
                                height: 36px;
                              "
                            />
                          </td>
                        </tr>
                      </table>

                      <p
                        style="
                          margin: 16px 0 0 0;
                          font-family: Arial, Helvetica, sans-serif;
                          font-size: 11px;
                          line-height: 16px;
                          font-weight: 700;
                          letter-spacing: 2.5px;
                          color: #93c5fd;
                          text-transform: uppercase;
                        "
                      >
                        Password Reset Request
                      </p>
                    </td>
                  </tr>

                  <!-- Body -->
                  <tr>
                    <td
                      class="ib-card-px"
                      align="center"
                      style="
                        background-color: #ffffff;
                        padding: 44px 44px 36px 44px;
                      "
                    >
                      <h1
                        class="ib-h1"
                        style="
                          margin: 0 0 10px 0;
                          font-family: 'Inter', Arial, Helvetica, sans-serif;
                          font-size: 24px;
                          line-height: 30px;
                          font-weight: 800;
                          color: #102a5c;
                        "
                      >
                        Reset Your Password
                      </h1>

                      <p
                        style="
                          margin: 0 0 28px 0;
                          font-family: Arial, Helvetica, sans-serif;
                          font-size: 14px;
                          line-height: 22px;
                          color: #374151;
                          max-width: 460px;
                        "
                      >
                        Hi {{firstName}}, we received a request to reset the
                        password for your InsightBox account
                        (<strong>{{recipientEmail}}</strong>). Click below to
                        choose a new one.
                      </p>

                      <!-- Primary CTA -->
                      <table
                        role="presentation"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                      >
                        <tr>
                          <td
                            align="center"
                            style="
                              border-radius: 10px;
                              background-color: #2563eb;
                            "
                          >
                            <a
                              href="{{resetUrl}}"
                              class="ib-btn"
                              style="
                                display: inline-block;
                                padding: 13px 40px;
                                font-family: Arial, Helvetica, sans-serif;
                                font-size: 15px;
                                font-weight: 700;
                                color: #ffffff;
                              "
                            >
                              Reset Password
                            </a>
                          </td>
                        </tr>
                      </table>

                      <p
                        style="
                          margin: 16px 0 0 0;
                          font-family: Arial, Helvetica, sans-serif;
                          font-size: 12px;
                          line-height: 19px;
                          color: #6b7280;
                        "
                      >
                        This link expires in
                        <strong style="color: #111827">
                          {{expiresInMinutes}} minutes
                        </strong>
                        and can only be used once.
                      </p>

                      <div
                        style="
                          width: 100%;
                          border-top: 1px solid #e5e7eb;
                          margin: 28px 0 20px 0;
                          font-size: 0;
                          line-height: 0;
                        "
                      >
                        &nbsp;
                      </div>

                      <p
                        style="
                          margin: 0 0 6px 0;
                          font-family: Arial, Helvetica, sans-serif;
                          font-size: 12.5px;
                          line-height: 19px;
                          color: #374151;
                          text-align: left;
                          width: 100%;
                        "
                      >
                        If the button above doesn't work, copy and paste this
                        link into your browser:
                      </p>

                      <p
                        style="
                          margin: 0 0 24px 0;
                          font-family: Arial, Helvetica, sans-serif;
                          font-size: 12.5px;
                          line-height: 19px;
                          text-align: left;
                          width: 100%;
                          word-break: break-all;
                        "
                      >
                        <a
                          href="{{resetUrl}}"
                          style="
                            color: #2563eb;
                            text-decoration: underline;
                          "
                        >
                          {{resetUrl}}
                        </a>
                      </p>

                      <!-- Unexpected request warning -->
                      <table
                        role="presentation"
                        width="100%"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                        style="
                          background-color: #fffbeb;
                          border: 1px solid #fde68a;
                          border-radius: 10px;
                        "
                      >
                        <tr>
                          <td
                            style="
                              padding: 14px 18px;
                              font-family: Arial, Helvetica, sans-serif;
                              font-size: 12.5px;
                              line-height: 19px;
                              color: #374151;
                              text-align: left;
                            "
                          >
                            <strong style="color: #92400e">
                              Didn't request this?
                            </strong>
                            Your password will not change unless you click the
                            link above and set a new one — you can safely
                            ignore this email. If you're concerned about
                            unauthorized access, contact your
                            administrator or
                            <a
                              href="mailto:{{supportEmail}}"
                              style="
                                color: #2563eb;
                                text-decoration: underline;
                              "
                            >
                              {{supportEmail}}
                            </a>
                            right away.
                          </td>
                        </tr>
                      </table>

                      <p
                        style="
                          margin: 24px 0 0 0;
                          font-family: Arial, Helvetica, sans-serif;
                          font-size: 13px;
                          line-height: 20px;
                          color: #374151;
                          text-align: left;
                          width: 100%;
                        "
                      >
                        Never share this link or your password with anyone,
                        including anyone claiming to be from InsightBox or
                        your organisation — we will never ask you for it.
                      </p>

                      <p
                        style="
                          margin: 22px 0 0 0;
                          font-family: Arial, Helvetica, sans-serif;
                          font-size: 13px;
                          line-height: 20px;
                          color: #374151;
                          text-align: left;
                          width: 100%;
                        "
                      >
                        Stay secure,<br />
                        The InsightBox Team
                      </p>
                    </td>
                  </tr>

                  <!-- Trust band -->
                  <tr>
                    <td
                      align="center"
                      style="
                        background-color: #f7f9fc;
                        border-top: 1px solid #e5e7eb;
                        padding: 20px 24px;
                      "
                    >
                      <table
                        role="presentation"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                      >
                        <tr>
                          <td style="padding: 0 6px">
                            <table
                              role="presentation"
                              cellpadding="0"
                              cellspacing="0"
                              border="0"
                              style="
                                background-color: #102a5c;
                                border-radius: 999px;
                              "
                            >
                              <tr>
                                <td
                                  style="
                                    padding: 7px 15px;
                                    font-family: Arial, Helvetica, sans-serif;
                                    font-size: 11.5px;
                                    font-weight: 600;
                                    color: #ffffff;
                                    white-space: nowrap;
                                  "
                                >
                                  &#128274; 256-bit Encrypted
                                </td>
                              </tr>
                            </table>
                          </td>

                          <td style="padding: 0 6px">
                            <table
                              role="presentation"
                              cellpadding="0"
                              cellspacing="0"
                              border="0"
                              style="
                                background-color: #102a5c;
                                border-radius: 999px;
                              "
                            >
                              <tr>
                                <td
                                  style="
                                    padding: 7px 15px;
                                    font-family: Arial, Helvetica, sans-serif;
                                    font-size: 11.5px;
                                    font-weight: 600;
                                    color: #ffffff;
                                    white-space: nowrap;
                                  "
                                >
                                  &#128737; Two-Factor Auth
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td
                      class="ib-footer-px"
                      align="center"
                      style="
                        background-color: #0b1e42;
                        padding: 26px 40px 30px 40px;
                        border-radius: 0 0 20px 20px;
                      "
                    >
                      <table
                        role="presentation"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                      >
                        <tr>
                          <td
                            style="
                              font-family: Arial, Helvetica, sans-serif;
                              font-size: 12px;
                              color: #c7d2e8;
                              padding: 0 10px;
                            "
                          >
                            <a
                              href="{{helpUrl}}"
                              style="
                                color: #c7d2e8;
                                text-decoration: underline;
                              "
                            >
                              Help Center
                            </a>
                          </td>

                          <td
                            style="
                              font-family: Arial, Helvetica, sans-serif;
                              font-size: 12px;
                              color: #4b5d82;
                            "
                          >
                            &middot;
                          </td>

                          <td
                            style="
                              font-family: Arial, Helvetica, sans-serif;
                              font-size: 12px;
                              color: #c7d2e8;
                              padding: 0 10px;
                            "
                          >
                            <a
                              href="mailto:{{supportEmail}}"
                              style="
                                color: #c7d2e8;
                                text-decoration: underline;
                              "
                            >
                              Contact Support
                            </a>
                          </td>
                        </tr>
                      </table>

                      <div
                        style="
                          width: 100%;
                          border-top: 1px solid #1c2f57;
                          margin: 20px 0 18px 0;
                          font-size: 0;
                          line-height: 0;
                        "
                      >
                        &nbsp;
                      </div>

                      <p
                        style="
                          margin: 0;
                          font-family: Arial, Helvetica, sans-serif;
                          font-size: 11.5px;
                          line-height: 18px;
                          color: #7c8cae;
                        "
                      >
                        This is an automated security notification sent to
                        {{recipientEmail}} — please do not reply to this
                        email.
                      </p>

                      <p
                        style="
                          margin: 12px 0 0 0;
                          font-family: Arial, Helvetica, sans-serif;
                          font-size: 11.5px;
                          line-height: 18px;
                          color: #5b6c93;
                        "
                      >
                        {{appVersion}} &middot; &copy; {{currentYear}}
                        InsightBox<br />
                        {{companyAddress}}
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
```

The EMAIL template deliberately contains no Dashboard link. A password-reset request can occur outside an authenticated session, so the only primary action is the reset URL itself.

* * *

## 10\. TypeScript Seed Definition

```typescript
export const PASSWORD_RESET_TEMPLATE_SEEDS = [
  {
    notificationTypeCode: 'PASSWORD_RESET',

    channel: 'EMAIL',

    locale: 'en-IN',

    subjectTemplate:
      'Reset your InsightBox password',

    bodyTemplatePath:
      'templates/password-reset/email/en-IN.html',

    shortBodyTemplate: null,

    requiredPlaceholders: [
      'firstName',
      'recipientEmail',
      'resetUrl',
      'expiresInMinutes',
      'viewInBrowserUrl',
      'logoUrl',
      'supportEmail',
      'helpUrl',
      'appVersion',

    ],

    contentFormat: 'HTML',

    status: 'ACTIVE',
  },
] as const;
```

Recommended repository layout:

```text
src/
└── modules/
    └── notifications/
        └── seed/
            └── templates/
                └── password-reset/
                    └── email/
                        └── en-IN.html
```

* * *

## 11\. Validation Rules

### Parent Configuration

Verify:

```text
PASSWORD_RESET
    → EXISTS
    → ACTIVE

PASSWORD_RESET + EMAIL
    → EXISTS
    → ACTIVE
```

Do not create Phase 1:

```text
PASSWORD_RESET + PUSH

PASSWORD_RESET + IN_APP
```

templates because the currently locked channel policy supports EMAIL only.

* * *

### Expected Template Count

```text
Expected PASSWORD_RESET Templates = 1
```

Exactly:

```text
EMAIL / en-IN
```

* * *

### Subject

Verify:

```text
subject_template =
Reset your InsightBox password
```

* * *

### Content

Verify:

```text
content_format = HTML

body_template IS NOT NULL

short_body_template = NULL
```

* * *

### Business Placeholder Contract

Verify `PASSWORD_RESET.required_placeholders_json` in:

```text
3.7.5. Notification Type Data Seeder
```

is:

```json
[
  "firstName",
  "resetUrl",
  "expiresInMinutes"
]
```

* * *

### EMAIL Placeholder Contract

Extracted placeholders must exactly match:

```text
appVersion
companyAddress
currentYear
expiresInMinutes
firstName
helpUrl
logoUrl
recipientEmail
resetUrl
supportEmail
viewInBrowserUrl
```

Order is not significant.

* * *

### Reset URL

Verify:

```text
{{resetUrl}}
```

is used for both:

```text
Reset Password CTA

Fallback Plain URL
```

Do not render two independently generated URLs.

* * *

### Reset-Link Expiry

Verify:

```text
{{expiresInMinutes}}
```

exists in:

```text
Preheader

Visible Expiry Message
```

and that its rendered value corresponds to the actual Identity password-reset expiry policy.

* * *

### One-Time Use

The template says the link:

```text
can only be used once
```

Identity must enforce this technically.

The template must not claim one-time use unless the underlying reset workflow invalidates the token after successful reset.

* * *

### Unexpected Request

Verify the EMAIL retains:

```text
Didn't request this?

Your password will not change unless you click the link
above and set a new one — you can safely ignore this email.
```

This wording is appropriate because the password has not yet changed.

* * *

### Runtime Configuration

Before enabling EMAIL delivery, verify:

```text
NOTIFICATION_BRAND_LOGO_URL

NOTIFICATION_HELP_URL

NOTIFICATION_SUPPORT_EMAIL

NOTIFICATION_COMPANY_ADDRESS
```

are configured.

Also verify Notifications can derive:

```text
viewInBrowserUrl

appVersion

currentYear
```

at render time.

* * *

### No Dashboard Dependency

Do not require:

```text
NOTIFICATION_APP_URL
```

for this template unless some future approved template change introduces an application URL.

The current password-reset template does not use:

```text
appUrl
```

and this is intentional.

* * *

### Unresolved Placeholder Validation

If rendered HTML still contains:

```text
{{...}}
```

delivery must fail before calling the EMAIL provider.

* * *

## 12\. Security Considerations

### Password Reset Request Enumeration

The Identity Forgot Password API should continue to return its approved generic public response regardless of whether the submitted identifier exists.

This notification is sent only when Identity internally resolves an eligible account and creates a password-reset request.

Notifications must not alter the API's anti-enumeration behavior.

* * *

### Reset URL Is Sensitive

`resetUrl` contains or represents sensitive account-recovery authorization material.

Never log it in:

```text
Application Logs

Audit Metadata

Tracing Attributes

Exception Messages

Seeder Logs
```

The provider receives the rendered URL for EMAIL delivery, but internal observability must treat it as sensitive.

* * *

### Do Not Persist Runtime Reset URL in Template Metadata

The template database row contains:

```text
{{resetUrl}}
```

not the real reset URL.

The actual reset URL belongs to a concrete notification instance.

* * *

### Reset Token Security

Identity remains authoritative for:

```text
Reset Token Hashing / Storage

Reset Token Expiry

One-Time Consumption

Revocation / Supersession

Password Reset Completion
```

Notifications must not independently inspect or validate the reset token.

* * *

### Safe Ignore Behavior

The template correctly says:

```text
Your password will not change unless you click the link
above and set a new one.
```

This communicates that an unsolicited password-reset request by itself does not modify the account.

* * *

### Anti-Phishing Guidance

Keep:

```text
Never share this link or your password with anyone,
including anyone claiming to be from InsightBox or your organisation —
we will never ask you for it.
```

The reset URL should be treated similarly to a credential while it is valid.

* * *

### EMAIL-Only Recovery

Phase 1 deliberately uses:

```text
EMAIL
```

as the password-reset recovery channel.

Do not silently fall back to:

```text
PUSH

IN_APP
```

because the user may not have an authenticated application session and those channels are not currently authorized for `PASSWORD_RESET`.

* * *

### HTML Encoding

Safely encode:

```text
firstName

recipientEmail

companyAddress
```

where inserted into HTML text.

* * *

### URL Validation

Validate:

```text
resetUrl

viewInBrowserUrl

logoUrl

helpUrl
```

before inserting them into HTML attributes.

`resetUrl` must use the approved InsightBox password-reset destination and must not allow arbitrary untrusted redirect destinations.

* * *

### No Secrets in Seed Content

Do not seed:

```text
Actual Reset Token

Actual Reset URL

Password

Password Hash

OTP

Access Token

Refresh Token

Provider Credential

Actual Recipient Email
```

* * *

## 13\. Suggested Seeder Log Output

Starting:

```text
[Seeder][Notification][Templates]
PASSWORD_RESET → EMAIL → en-IN → Starting
```

Created:

```text
[Seeder][Notification][Templates]
PASSWORD_RESET → EMAIL → en-IN → CREATED
```

Existing:

```text
[Seeder][Notification][Templates]
PASSWORD_RESET → EMAIL → en-IN → EXISTS
```

Updated:

```text
[Seeder][Notification][Templates]
PASSWORD_RESET → EMAIL → en-IN

subject_template → UPDATED
body_template → UPDATED
required_placeholders_json → UPDATED

Result:
UPDATED
```

Placeholder mismatch example:

```text
[Seeder][Notification][Templates]
PASSWORD_RESET → EMAIL → en-IN

ERROR:
Template placeholder mismatch

Expected:
expiresInMinutes

Detected:
expiresAt

Seeder aborted.
```

Do not log:

```text
Reset URL

Reset Token

Rendered EMAIL

Recipient Email

Password

Password Hash

Access Token

Refresh Token

Provider Credential
```

Safe diagnostics:

```text
notification_type_code

channel

locale

template ID

placeholder names

seed operation
```

* * *

## 14\. Final Locked Template Record

```text
PASSWORD_RESET
└── EMAIL
    └── en-IN
        │
        ├── Subject
        │   └── Reset your InsightBox password
        │
        ├── Content Format
        │   └── HTML
        │
        ├── Business Context — Identity
        │   ├── firstName
        │   ├── resetUrl
        │   └── expiresInMinutes
        │
        ├── Recipient Context
        │   └── recipientEmail
        │
        ├── Notification Runtime Config
        │   ├── logoUrl
        │   ├── helpUrl
        │   ├── supportEmail
        │   └── companyAddress
        │
        ├── Rendering Context
        │   ├── viewInBrowserUrl
        │   ├── appVersion
        │   └── currentYear
        │
        ├── Reset Link
        │   ├── Time-Bound
        │   └── Single Use
        │
        ├── Mandatory Notification
        │   └── YES
        │
        ├── Mandatory EMAIL
        │   └── YES
        │
        ├── Scheduling
        │   └── NOT ALLOWED
        │
        └── Broadcast
            └── NOT ALLOWED
```

The ownership model remains:

```text
Identity
    → Password Reset Request
    → Reset Token
    → Reset URL
    → Reset Expiry
    → One-Time-Use Enforcement

    → Provides expiresInMinutes
    → Requests PASSWORD_RESET

Notifications
    → Resolves recipientEmail
    → Resolves branding / support configuration
    → Resolves rendering context
    → Selects EMAIL / en-IN template
    → Renders
    → Delivers
```

Final database impact:

```text
notification_templates

PASSWORD_RESET
+
EMAIL
+
en-IN

=
1 ACTIVE template row
```
