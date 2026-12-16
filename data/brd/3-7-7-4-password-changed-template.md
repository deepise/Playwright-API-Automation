---
pageId: "101974017"
title: "3.7.7.4. Password Changed Template"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-16T02:04:35.531Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/101974017/3.7.7.4.+Password+Changed+Template"
parentId: "99483650"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap","3.7.7. Notification Template Data Seeder"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.7.4. Password Changed Template

|  |
| --- |

> **Info**
>
> **Bank-neutral contract (2026-10-15).** `bankName` is not used by these templates. Password Changed messages must work for users without a single bank context: internal Sales users, Super Admin, users with several tenant relationships, and users with no bank. No tenant is chosen and no bank name is invented. Identity supplies `firstName` from its user record; a blank value is sent as `there`. Identity owns the change timestamp.

## 1\. Template Identity

| Property | Value |
| --- | --- |
| Notification Type | `PASSWORD_CHANGED` |
| Business Name | Password Changed |
| Channels | `EMAIL`, `PUSH`, `IN_APP` |
| Locale | `en-IN` |
| Status | `ACTIVE` |
| Mandatory Notification | Yes |
| Schedulable | No |
| Broadcast | No |

This template family is used after a user's InsightBox password has been successfully changed.

The notification confirms:

```text
The password change has already completed.

The user is informed when the change occurred.

The user is given a clear security warning if they
did not initiate the change.

The user is directed to contact their administrator
or InsightBox Support if the change was unauthorized.
```

The EMAIL template explicitly states that the password was successfully changed and displays the change date/time.

The parent records must already exist through:

```text
3.7.5. Notification Type Data Seeder

PASSWORD_CHANGED
        ↓

3.7.6. Notification Type Channel Data Seeder

PASSWORD_CHANGED + EMAIL
PASSWORD_CHANGED + PUSH
PASSWORD_CHANGED + IN_APP
        ↓

3.7.7.4. Password Changed Template

PASSWORD_CHANGED + EMAIL  + en-IN
PASSWORD_CHANGED + PUSH   + en-IN
PASSWORD_CHANGED + IN_APP + en-IN
```

* * *

## 2\. Final Seed Records

### EMAIL

| `notification_type_code` | `channel` | `locale` | `subject_template` | `content_format` | `status` |
| --- | --- | --- | --- | --- | --- |
| `PASSWORD_CHANGED` | `EMAIL` | `en-IN` | `Your InsightBox password was changed` | `HTML` | `ACTIVE` |

### PUSH

| `notification_type_code` | `channel` | `locale` | `subject_template` | `body_template` | `content_format` | `status` |
| --- | --- | --- | --- | --- | --- | --- |
| `PASSWORD_CHANGED` | `PUSH` | `en-IN` | `Password changed` | `Your InsightBox password was changed. If this wasn't you, secure your account immediately.` | `TEXT` | `ACTIVE` |

### IN\_APP

| `notification_type_code` | `channel` | `locale` | `subject_template` | `body_template` | `content_format` | `status` |
| --- | --- | --- | --- | --- | --- | --- |
| `PASSWORD_CHANGED` | `IN_APP` | `en-IN` | `Your password was changed` | `Your InsightBox password was changed on {{changeDate}} at {{changeTime}}. If this wasn't you, contact your administrator or InsightBox Support immediately.` | `TEXT` | `ACTIVE` |

Three rows are therefore created in:

```text
notification_templates
```

for:

```text
PASSWORD_CHANGED
+
EMAIL
+
en-IN

PASSWORD_CHANGED
+
PUSH
+
en-IN

PASSWORD_CHANGED
+
IN_APP
+
en-IN
```

* * *

## 3\. Purpose

The purpose of the Password Changed notification is to confirm a completed account-security change.

It communicates:

```text
The user's password was successfully changed.

The date/time of the change.

The user may continue to sign in using the new password.

If the user did not make the change, the account
may be compromised and immediate action is required.
```

The notification does not:

```text
Change the password

Reset the password

Generate a reset token

Revoke sessions by itself

Authenticate the user

Determine whether a password change was authorized
```

Those responsibilities remain with Identity and the relevant security workflow.

Conceptually:

```text
Identity
    → Successfully Changes Password
    → Applies Password History Policy
    → Applies Session / Token Security Policy
    → Captures Change Timestamp
    → Requests PASSWORD_CHANGED Notification

Notifications
    → Resolves PASSWORD_CHANGED
    → Resolves Eligible Channels
    → Resolves en-IN Templates
    → Enriches Rendering Context
    → Renders
    → Delivers
```

* * *

## 4\. Subject / Title

### EMAIL Subject

Final EMAIL subject:

```text
Your InsightBox password was changed
```

The HTML document already uses:

```html
<title>Your InsightBox Password Was Changed</title>
```

The visible EMAIL hierarchy is:

```text
Hero:
Password Changed

Heading:
Your Password Has Been Changed
```

* * *

### PUSH Title

Final PUSH title:

```text
Password changed
```

Final PUSH body:

```text
Your InsightBox password was changed. If this wasn't you,
secure your account immediately.
```

The PUSH intentionally does not expose:

```text
recipientEmail

changeDate

changeTime
```

on a device lock screen.

This is a security-sensitive notification and the PUSH copy should remain concise.

* * *

### IN\_APP Title

Final IN\_APP title:

```text
Your password was changed
```

Final IN\_APP body:

```text
Your InsightBox password was changed on {{changeDate}}
at {{changeTime}}. If this wasn't you, contact your
administrator or InsightBox Support immediately.
```

IN\_APP can safely provide more context than PUSH because it is displayed inside the authenticated application experience.

* * *

## 5\. Business Placeholders

The `PASSWORD_CHANGED` notification-type business contract should require:

```text
firstName

changeDate

changeTime
```

Recommended `PASSWORD_CHANGED.required_placeholders_json`:

```json
[
  "firstName",
  "changeDate",
  "changeTime"
]
```

This replaces the previously empty `PASSWORD_CHANGED` business-placeholder contract in `3.7.5`.

* * *

### `firstName`

Purpose:

```text
Personalize the EMAIL communication.
```

Identity supplies `firstName` from its trusted user record (`users.first_name`, NOT NULL, `NVARCHAR(100)`, trimmed on write). Identity is its only supplier; Notifications never derives it. The stored value can't be blank under the current schema. If a blank or whitespace-only value is ever supplied, Identity sends the bank-neutral fallback `there`, so the greeting renders "Hi there,". The notification is never rejected because of a missing greeting.

The EMAIL uses:

```text
Hi {{firstName}}
```

* * *

* * *

### `changeDate`

Purpose:

```text
Human-readable date on which the password change completed.
```

Example:

```text
07 October 2026
```

The exact presentation format should be standardized by the Notification rendering layer or supplied in display-ready form according to the final contract.

* * *

### `changeTime`

Purpose:

```text
Human-readable time at which the password change completed.
```

Example:

```text
5:45 PM IST
```

The timezone shown to the user must follow the platform's agreed display-timezone policy.

Do not render an ambiguous timestamp without timezone context if the final formatting contract requires one.

* * *

## 6\. Template-Specific Placeholders

Each channel has its own rendering contract.

### EMAIL Placeholder Set

The final EMAIL template requires:

```text
firstName
recipientEmail
changeDate
changeTime
viewInBrowserUrl
logoUrl
appUrl
supportEmail
helpUrl
appVersion
currentYear
companyAddress
```

Recommended EMAIL `required_placeholders_json`:

```json
[
  "firstName",
  "recipientEmail",
  "changeDate",
  "changeTime",
  "viewInBrowserUrl",
  "logoUrl",
  "appUrl",
  "supportEmail",
  "helpUrl",
  "appVersion",
  "currentYear",
  "companyAddress"
]
```

* * *

### PUSH Placeholder Set

PUSH title:

```text
Password changed
```

PUSH body:

```text
Your InsightBox password was changed. If this wasn't you,
secure your account immediately.
```

Required placeholders:

```json
[]
```

No recipient-specific data is necessary for PUSH.

* * *

### IN\_APP Placeholder Set

IN\_APP title:

```text
Your password was changed
```

IN\_APP body:

```text
Your InsightBox password was changed on {{changeDate}}
at {{changeTime}}. If this wasn't you, contact your
administrator or InsightBox Support immediately.
```

Required placeholders:

```json
[
  "changeDate",
  "changeTime"
]
```

* * *

## 7\. Placeholder Ownership

### Identity / Business Context

Identity supplies:

```text
firstName
changeDate
changeTime
```

Identity owns:

```text
Password Change

Password History

Password Security Policy

Change Timestamp

Session / Refresh Token Consequences
```

* * *

### Recipient Context

Notifications resolves:

```text
recipientEmail
```

from the resolved recipient/delivery context.

Identity does not need to duplicate the recipient email inside the business template-variable payload.

* * *

### Notification Runtime Configuration

Notifications resolves:

```text
appUrl
logoUrl
helpUrl
supportEmail
companyAddress
```

Recommended configuration mappings:

```text
appUrl
    ← NOTIFICATION_APP_URL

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

appVersion
    → deployed application/build metadata

currentYear
    → current UTC year during rendering
```

* * *

### Complete EMAIL Resolution

```text
Identity Business Context
├── firstName
├── changeDate
└── changeTime

Recipient Context
└── recipientEmail

Notification Runtime Config
├── appUrl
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

### PUSH Resolution

```text
No template variables required
        ↓
Render PUSH
```

* * *

### IN\_APP Resolution

```text
Identity Business Context
├── changeDate
└── changeTime
        ↓
Render IN_APP
```

* * *

## 8\. Approved Template Content

### EMAIL Source-Controlled Template Path

Recommended:

```text
src/
└── modules/
    └── notifications/
        └── seed/
            └── templates/
                └── password-changed/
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

    <title>Your InsightBox Password Was Changed</title>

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
      Your InsightBox password was changed on {{changeDate}} at
      {{changeTime}}. Wasn't you? Act now.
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
                        Password Changed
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
                      <!-- Success badge -->
                      <table
                        role="presentation"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                        style="margin: 0 0 20px 0"
                      >
                        <tr>
                          <td
                            width="56"
                            height="56"
                            align="center"
                            valign="middle"
                            style="
                              width: 56px;
                              height: 56px;
                              border-radius: 50%;
                              background-color: #dcfce7;
                              font-family: Arial, Helvetica, sans-serif;
                              font-size: 26px;
                              line-height: 56px;
                            "
                          >
                            &#9989;
                          </td>
                        </tr>
                      </table>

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
                        Your Password Has Been Changed
                      </h1>

                      <p
                        style="
                          margin: 0 0 6px 0;
                          font-family: Arial, Helvetica, sans-serif;
                          font-size: 14px;
                          line-height: 22px;
                          color: #374151;
                          max-width: 460px;
                        "
                      >
                        Hi {{firstName}}, this confirms that the password for
                        your InsightBox account
                        (<strong>{{recipientEmail}}</strong>) was
                        successfully changed.
                      </p>

                      <p
                        style="
                          margin: 0 0 28px 0;
                          font-family: Arial, Helvetica, sans-serif;
                          font-size: 13px;
                          line-height: 20px;
                          color: #6b7280;
                        "
                      >
                        {{changeDate}} at {{changeTime}}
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
                              href="{{appUrl}}"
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
                              Sign In to InsightBox
                            </a>
                          </td>
                        </tr>
                      </table>

                      <div
                        style="
                          width: 100%;
                          border-top: 1px solid #e5e7eb;
                          margin: 32px 0 22px 0;
                          font-size: 0;
                          line-height: 0;
                        "
                      >
                        &nbsp;
                      </div>

                      <!-- Unauthorized-change warning -->
                      <table
                        role="presentation"
                        width="100%"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                        style="
                          background-color: #fef2f2;
                          border: 1px solid #fca5a5;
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
                            <strong style="color: #991b1b">
                              Didn't make this change?
                            </strong>
                            Your account password has already been updated —
                            if this wasn't you, your account may be
                            compromised. Contact your administrator or
                            <a
                              href="mailto:{{supportEmail}}"
                              style="
                                color: #dc2626;
                                text-decoration: underline;
                                font-weight: 700;
                              "
                            >
                              {{supportEmail}}
                            </a>
                            immediately.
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
                        Never share your password with anyone, including
                        anyone claiming to be from InsightBox or your organisation —
                        we will never ask you for it.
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
                              href="{{appUrl}}"
                              style="
                                color: #c7d2e8;
                                text-decoration: underline;
                              "
                            >
                              Dashboard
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

* * *

### PUSH Content

Recommended source-controlled path:

```text
src/
└── modules/
    └── notifications/
        └── seed/
            └── templates/
                └── password-changed/
                    └── push/
                        └── en-IN.txt
```

Content:

```text
Title:
Password changed

Body:
Your InsightBox password was changed. If this wasn't you, secure your account immediately.
```

Recommended:

```text
content_format = TEXT

short_body_template = NULL

required_placeholders_json = []
```

* * *

### IN\_APP Content

Recommended source-controlled path:

```text
src/
└── modules/
    └── notifications/
        └── seed/
            └── templates/
                └── password-changed/
                    └── in-app/
                        └── en-IN.txt
```

Content:

```text
Title:
Your password was changed

Body:
Your InsightBox password was changed on {{changeDate}} at {{changeTime}}. If this wasn't you, contact your administrator or InsightBox Support immediately.
```

Recommended:

```text
content_format = TEXT

short_body_template = NULL
```

Required placeholders:

```json
[
  "changeDate",
  "changeTime"
]
```

* * *

## 9\. TypeScript Seed Definition

```typescript
export const PASSWORD_CHANGED_TEMPLATE_SEEDS = [
  {
    notificationTypeCode: 'PASSWORD_CHANGED',

    channel: 'EMAIL',

    locale: 'en-IN',

    subjectTemplate:
      'Your InsightBox password was changed',

    bodyTemplatePath:
      'templates/password-changed/email/en-IN.html',

    shortBodyTemplate: null,

    requiredPlaceholders: [
      'firstName',
      'recipientEmail',
      'changeDate',
      'changeTime',
      'viewInBrowserUrl',
      'logoUrl',
      'appUrl',
      'supportEmail',
      'helpUrl',
      'appVersion',

    ],

    contentFormat: 'HTML',

    status: 'ACTIVE',
  },

  {
    notificationTypeCode: 'PASSWORD_CHANGED',

    channel: 'PUSH',

    locale: 'en-IN',

    subjectTemplate:
      'Password changed',

    bodyTemplate:
      "Your InsightBox password was changed. If this wasn't you, secure your account immediately.",

    shortBodyTemplate: null,

    requiredPlaceholders: [],

    contentFormat: 'TEXT',

    status: 'ACTIVE',
  },

  {
    notificationTypeCode: 'PASSWORD_CHANGED',

    channel: 'IN_APP',

    locale: 'en-IN',

    subjectTemplate:
      'Your password was changed',

    bodyTemplate:
      "Your InsightBox password was changed on {{changeDate}} at {{changeTime}}. If this wasn't you, contact your administrator or InsightBox Support immediately.",

    shortBodyTemplate: null,

    requiredPlaceholders: [
      'changeDate',
      'changeTime',
    ],

    contentFormat: 'TEXT',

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
                └── password-changed/
                    ├── email/
                    │   └── en-IN.html
                    │
                    ├── push/
                    │   └── en-IN.txt
                    │
                    └── in-app/
                        └── en-IN.txt
```

* * *

## 10\. Validation Rules

### Parent Configuration

Verify:

```text
PASSWORD_CHANGED
    → EXISTS
    → ACTIVE
```

Verify all three mappings exist:

```text
PASSWORD_CHANGED + EMAIL

PASSWORD_CHANGED + PUSH

PASSWORD_CHANGED + IN_APP
```

and all are:

```text
ACTIVE
```

* * *

### Expected Template Count

```text
Expected PASSWORD_CHANGED Templates = 3
```

Exactly:

```text
EMAIL / en-IN

PUSH / en-IN

IN_APP / en-IN
```

* * *

### EMAIL Validation

Verify:

```text
subject_template =
Your InsightBox password was changed

content_format =
HTML

body_template IS NOT NULL

short_body_template =
NULL
```

Extracted placeholders must exactly match:

```text
appUrl
appVersion
changeDate
changeTime
companyAddress
currentYear
firstName
helpUrl
logoUrl
recipientEmail
supportEmail
viewInBrowserUrl
```

* * *

### PUSH Validation

Verify:

```text
subject_template =
Password changed
```

Body:

```text
Your InsightBox password was changed.
If this wasn't you, secure your account immediately.
```

Required placeholder set:

```text
EMPTY
```

* * *

### IN\_APP Validation

Verify:

```text
subject_template =
Your password was changed
```

Body:

```text
Your InsightBox password was changed on {{changeDate}}
at {{changeTime}}. If this wasn't you, contact your
administrator or InsightBox Support immediately.
```

Required placeholders:

```text
changeDate
changeTime
```

* * *

### Business Placeholder Contract

Verify `PASSWORD_CHANGED.required_placeholders_json` in:

```text
3.7.5. Notification Type Data Seeder
```

is updated to:

```json
[
  "firstName",
  "changeDate",
  "changeTime"
]
```

* * *

### Runtime Configuration

Before EMAIL delivery is enabled, verify:

```text
NOTIFICATION_APP_URL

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

at rendering time.

* * *

### Timestamp Validation

Verify:

```text
changeDate
changeTime
```

represent the actual successful password-change timestamp.

Do not use:

```text
Notification Send Time
```

as a substitute for:

```text
Password Change Time
```

because the EMAIL is describing when the security event occurred.

* * *

### CTA Validation

Verify:

```text
Sign In to InsightBox
    → {{appUrl}}
```

Do not change this CTA to a password-reset URL.

The notification confirms a completed password change.

Recovery from an unauthorized change belongs to the appropriate security/recovery workflow.

* * *

### Security Warning

Verify the EMAIL retains:

```text
Didn't make this change?

Your account password has already been updated —
if this wasn't you, your account may be compromised.
```

This is intentionally stronger than the warning in a password-reset-request message because the password change has already completed.

* * *

### Unresolved Placeholder Validation

Any remaining:

```text
{{...}}
```

after rendering must prevent provider delivery.

* * *

## 11\. Security Considerations

### Mandatory Security Notification

`PASSWORD_CHANGED` is a mandatory security notification.

It must not be completely suppressed through ordinary user notification preferences.

Channel-level mandatory policy remains defined in:

```text
notification_type_channels
```

* * *

### Trigger Timing

The notification must be emitted only after:

```text
Password Change
    → SUCCESS
```

It must not be generated merely because:

```text
Password Change Requested

OTP Generated

Reset Token Validated

New Password Submitted
```

unless the actual password update has successfully committed.

* * *

### Transaction Boundary

The security event and notification request should be coordinated so that the platform does not send:

```text
Your password was changed
```

if the password-change transaction ultimately fails or rolls back.

* * *

### Do Not Send Password

The notification must never contain:

```text
Old Password

New Password

Password Hash

Password Hint

Password History

Credential Record Details
```

* * *

### PUSH Privacy

PUSH intentionally excludes:

```text
recipientEmail

changeDate

changeTime

firstName
```

to minimize account information exposed on a device lock screen.

* * *

### Recipient Context

EMAIL displays:

```text
recipientEmail
```

to clarify which account was changed.

This is appropriate in the recipient's email message but should not be unnecessarily logged by Notification processing.

* * *

### Unauthorized Change

If the user did not make the change, the message directs them to:

```text
Their Administrator

or

InsightBox Support
```

immediately.

A future dedicated compromised-account workflow may add a security-action URL, but no such URL should be invented in this template until that workflow exists.

* * *

### Password Anti-Phishing Guidance

Keep:

```text
Never share your password with anyone,
including anyone claiming to be from InsightBox
or your organisation — we will never ask you for it.
```

This is aligned with the security purpose of the message.

* * *

### HTML Encoding

Safely encode:

```text
firstName
recipientEmail
changeDate
changeTime
companyAddress
```

before HTML insertion where applicable.

* * *

### URL Validation

Validate:

```text
viewInBrowserUrl
logoUrl
appUrl
helpUrl
```

before rendering them into HTML attributes.

* * *

### No Secrets in Seed Content

Do not seed:

```text
Password

Password Hash

OTP

Reset Token

Access Token

Refresh Token

Provider Credential

Actual Recipient Email
```

* * *

## 12\. Suggested Seeder Log Output

Starting:

```text
[Seeder][Notification][Templates]
PASSWORD_CHANGED → Starting
```

EMAIL:

```text
[Seeder][Notification][Templates]
PASSWORD_CHANGED → EMAIL → en-IN → CREATED
```

PUSH:

```text
[Seeder][Notification][Templates]
PASSWORD_CHANGED → PUSH → en-IN → CREATED
```

IN\_APP:

```text
[Seeder][Notification][Templates]
PASSWORD_CHANGED → IN_APP → en-IN → CREATED
```

Completion:

```text
[Seeder][Notification][Templates]
PASSWORD_CHANGED → Completed

Expected: 3
Created: 3
Updated: 0
Existing: 0
Failed: 0
```

Placeholder mismatch example:

```text
[Seeder][Notification][Templates]
PASSWORD_CHANGED → EMAIL → en-IN

ERROR:
Template placeholder mismatch

Expected:
changeDate
changeTime

Seeder aborted.
```

Do not log:

```text
Full Rendered EMAIL

Recipient Email

Password

Password Hash

OTP

Reset Token

Access Token

Refresh Token

Provider Credentials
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

## 13\. Final Locked Template Records

```text
PASSWORD_CHANGED
│
├── EMAIL
│   └── en-IN
│       │
│       ├── Subject
│       │   └── Your InsightBox password was changed
│       │
│       ├── Content Format
│       │   └── HTML
│       │
│       ├── Business Context — Identity
│       │   ├── firstName
│       │   ├── changeDate
│       │   └── changeTime
│       │
│       ├── Recipient Context
│       │   └── recipientEmail
│       │
│       ├── Notification Runtime Config
│       │   ├── appUrl
│       │   ├── logoUrl
│       │   ├── helpUrl
│       │   ├── supportEmail
│       │   └── companyAddress
│       │
│       ├── Rendering Context
│       │   ├── viewInBrowserUrl
│       │   ├── appVersion
│       │   └── currentYear
│       │
│       └── Status
│           └── ACTIVE
│
├── PUSH
│   └── en-IN
│       │
│       ├── Title
│       │   └── Password changed
│       │
│       ├── Body
│       │   └── Your InsightBox password was changed.
│       │       If this wasn't you, secure your account
│       │       immediately.
│       │
│       ├── Required Placeholders
│       │   └── NONE
│       │
│       ├── Content Format
│       │   └── TEXT
│       │
│       └── Status
│           └── ACTIVE
│
└── IN_APP
    └── en-IN
        │
        ├── Title
        │   └── Your password was changed
        │
        ├── Body
        │   └── Your InsightBox password was changed on
        │       {{changeDate}} at {{changeTime}}.
        │       If this wasn't you, contact your
        │       administrator or InsightBox Support
        │       immediately.
        │
        ├── Required Placeholders
        │   ├── changeDate
        │   └── changeTime
        │
        ├── Content Format
        │   └── TEXT
        │
        └── Status
            └── ACTIVE
```

The ownership model remains:

```text
Identity
    → Completes Password Change
    → Owns Password / Credential Security
    → Owns Change Timestamp

    → Provides changeTime
    → Requests PASSWORD_CHANGED

Notifications
    → Resolves recipientEmail
    → Resolves shared URLs / branding / support config
    → Resolves rendering context
    → Selects EMAIL / PUSH / IN_APP template
    → Renders
    → Delivers
```

Final database impact:

```text
notification_templates

PASSWORD_CHANGED + EMAIL  + en-IN
PASSWORD_CHANGED + PUSH   + en-IN
PASSWORD_CHANGED + IN_APP + en-IN

=
3 ACTIVE template rows
```
