---
pageId: "100335617"
title: "3.7.7.2. User Welcome / Registration Complete Template"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-06T17:07:25.627Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/100335617/3.7.7.2.+User+Welcome+Registration+Complete+Template"
parentId: "99483650"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap","3.7.7. Notification Template Data Seeder"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.7.2. User Welcome / Registration Complete Template

|  |
| --- |

## 1\. Template Identity

| Property | Value |
| --- | --- |
| Notification Type | `USER_WELCOME` |
| Business Name | User Welcome / Registration Complete |
| Channels | `EMAIL`, `PUSH`, `IN_APP` |
| Locale | `en-IN` |
| Status | `ACTIVE` |
| Mandatory Notification | No |
| Schedulable | No |
| Broadcast | No |

This template is used after a user's registration/onboarding is successfully completed.

The communication confirms that:

```text
The InsightBox account is registered and ready.

The user's password is set.

The user's identity has been verified.

Two-factor authentication is active.

The user can now access InsightBox.
```

The supplied HTML explicitly presents the message as:

```
Registration Complete

You're All Set, {{firstName}}!

Your InsightBox account for {{bankName}}
is registered and ready to go.
```

and includes a primary CTA to the dashboard.

The parent records must already exist through:

```
3.7.5. Notification Type Data Seeder

USER_WELCOME
        ↓

3.7.6. Notification Type Channel Data Seeder

USER_WELCOME + EMAIL
USER_WELCOME + PUSH
USER_WELCOME + IN_APP
        ↓

3.7.7.2. User Welcome / Registration Complete Template

USER_WELCOME + EMAIL  + en-IN
USER_WELCOME + PUSH   + en-IN
USER_WELCOME + IN_APP + en-IN
```

* * *

## 2\. Final Seed Records

### EMAIL

| `notification_type_code` | `channel` | `locale` | `subject_template` | `content_format` | `status` |
| --- | --- | --- | --- | --- | --- |
| `USER_WELCOME` | `EMAIL` | `en-IN` | `Welcome to InsightBox` | `HTML` | `ACTIVE` |

### PUSH

| `notification_type_code` | `channel` | `locale` | `subject_template` | `body_template` | `content_format` | `status` |
| --- | --- | --- | --- | --- | --- | --- |
| `USER_WELCOME` | `PUSH` | `en-IN` | `Welcome to InsightBox` | `Your InsightBox account for {{bankName}} is ready. Open the app to get started.` | `TEXT` | `ACTIVE` |

### IN\_APP

| `notification_type_code` | `channel` | `locale` | `subject_template` | `body_template` | `content_format` | `status` |
| --- | --- | --- | --- | --- | --- | --- |
| `USER_WELCOME` | `IN_APP` | `en-IN` | `You're all set, {{firstName}}!` | `Your InsightBox account for {{bankName}} is registered and ready to go. Explore your dashboard to get started.` | `TEXT` | `ACTIVE` |

Three rows will therefore be created in:

```
notification_templates
```

for:

```
USER_WELCOME
+
EMAIL
+
en-IN

USER_WELCOME
+
PUSH
+
en-IN

USER_WELCOME
+
IN_APP
+
en-IN
```

* * *

## 3\. Purpose

The purpose of the User Welcome / Registration Complete notification is to confirm successful onboarding.

It communicates:

```
Registration succeeded.

The account is ready.

The user can begin using InsightBox.

The user's security setup is complete.

The user can proceed to the dashboard.
```

The supplied EMAIL template additionally provides:

```
Name

Email

Dashboard CTA

Suggested next steps

Security confirmation

Support information
```

The HTML displays the user's `fullName` and `recipientEmail` in an account-details panel.

It also presents three suggested next steps:

```
1. Explore the dashboard.

2. Set default Financial Year and Branch filters.

3. Contact the bank administrator if different
   role or branch access is required.
```

The notification does not:

```
Create the account

Set the password

Verify identity

Enable MFA

Assign roles

Grant dashboard access
```

Those operations must already have succeeded before `USER_WELCOME` is requested.

* * *

## 4\. Subject / Title

### EMAIL Subject

Final subject:

```
Welcome to InsightBox
```

The supplied HTML already contains:

```html
<title>Welcome to InsightBox</title>
```

The visible hero label is:

```
Registration Complete
```

and the body heading is:

```
You're All Set, {{firstName}}!
```

Therefore:

```
EMAIL Subject
    → Welcome to InsightBox

HTML <title>
    → Welcome to InsightBox

Hero Label
    → Registration Complete

Visible H1
    → You're All Set, {{firstName}}!
```

is consistent.

* * *

### PUSH Title

Final PUSH title:

```
Welcome to InsightBox
```

Final PUSH body:

```
Your InsightBox account for {{bankName}} is ready.
Open the app to get started.
```

This intentionally keeps the same positive account-ready language as the EMAIL while staying concise for a mobile notification.

* * *

### IN\_APP Title

Final IN\_APP title:

```
You're all set, {{firstName}}!
```

Final IN\_APP body:

```
Your InsightBox account for {{bankName}} is registered
and ready to go. Explore your dashboard to get started.
```

This mirrors the supplied EMAIL heading and its registration-complete wording.

* * *

## 5\. Business Placeholders

The `USER_WELCOME` notification-type business contract should require:

```
firstName

bankName
```

These values are needed across the channel set.

### `firstName`

Purpose:

```
Personalize the successful-registration message.
```

Used by:

```
EMAIL

IN_APP
```

The EMAIL preheader and visible H1 both use the user's first name.

* * *

### `bankName`

Purpose:

```
Identify the bank/tenant for which the InsightBox
account has been activated.
```

Used by:

```
EMAIL

PUSH

IN_APP
```

The supplied EMAIL states:

```
Your InsightBox account for {{bankName}}
is registered and ready to go.
```

* * *

### Business Contract

Recommended `USER_WELCOME.required_placeholders_json`:

```json
[
  "firstName",
  "bankName"
]
```

Do not require all EMAIL-specific rendering placeholders at notification-type level.

Those belong to the individual template record.

* * *

## 6\. Template-Specific Placeholders

Each channel has its own rendering contract.

### EMAIL Placeholder Set

The complete placeholder set extracted from the supplied HTML is:

```
firstName
fullName
bankName
recipientEmail
appUrl
viewInBrowserUrl
logoUrl
helpUrl
supportEmail
appVersion
currentYear
companyAddress
```

The HTML uses:

- `{{firstName}}` in the preheader and heading.

- `{{bankName}}` throughout the registration message/footer.

- `{{fullName}}` in the account-details panel.

- `{{recipientEmail}}` in account details and security confirmation.

- `{{appUrl}}` for the Dashboard CTA and footer Dashboard link.

- `{{logoUrl}}`, `{{viewInBrowserUrl}}`, `{{helpUrl}}`, and `{{supportEmail}}` for shared rendering/navigation.

- `{{appVersion}}`, `{{currentYear}}`, and `{{companyAddress}}` in the footer.

Recommended EMAIL `required_placeholders_json`:

```json
[
  "firstName",
  "fullName",
  "bankName",
  "recipientEmail",
  "appUrl",
  "viewInBrowserUrl",
  "logoUrl",
  "helpUrl",
  "supportEmail",
  "appVersion",
  "currentYear",
  "companyAddress"
]
```

* * *

### PUSH Placeholder Set

PUSH title:

```
Welcome to InsightBox
```

PUSH body:

```
Your InsightBox account for {{bankName}} is ready.
Open the app to get started.
```

Required placeholders:

```
[
  "bankName"
]
```

No recipient name is required for PUSH.

* * *

### IN\_APP Placeholder Set

IN\_APP title:

```
You're all set, {{firstName}}!
```

IN\_APP body:

```
Your InsightBox account for {{bankName}} is registered
and ready to go. Explore your dashboard to get started.
```

Required placeholders:

```json
[
  "firstName",
  "bankName"
]
```

* * *

## 7\. Placeholder Ownership

Not every placeholder should be supplied by the calling Identity workflow.

### Identity / Business Context

Identity supplies:

```
firstName

bankName
```

These values constitute the `USER_WELCOME` business-level contract.

* * *

### Recipient Context

Notifications resolves:

```
fullName

recipientEmail
```

from the resolved user/recipient context where available.

This avoids requiring Identity to pass:

```
firstName
fullName
recipientEmail
```

as duplicate representations of the same user.

`firstName` remains explicitly part of the business payload because it is used for personalized presentation across channels.

* * *

### Notification Runtime Configuration

Notifications resolves:

```
logoUrl

helpUrl

supportEmail

companyAddress

appUrl
```

Recommended mappings:

```
logoUrl
    ← NOTIFICATION_BRAND_LOGO_URL

helpUrl
    ← NOTIFICATION_HELP_URL

supportEmail
    ← NOTIFICATION_SUPPORT_EMAIL

companyAddress
    ← NOTIFICATION_COMPANY_ADDRESS

appUrl
    ← NOTIFICATION_APP_URL
```

`NOTIFICATION_APP_URL` should be added to:

```
3.3.10.2. Notification Non-Secret Config
```

because the Dashboard destination may vary by environment.

Example:

```
LOCAL
    → http://localhost:5173

DEV
    → DEV application URL

QA
    → QA application URL

UAT
    → UAT application URL

PROD
    → Production InsightBox URL
```

Do not store the app URL as a code constant.

* * *

### Runtime / Rendering Context

Notifications derives:

```
viewInBrowserUrl

appVersion

currentYear
```

Recommended sources:

```
viewInBrowserUrl
    → generated for the concrete notification instance
      where View-in-Browser is supported

appVersion
    → deployed application/build metadata

currentYear
    → current UTC year during rendering
```

* * *

### Complete EMAIL Resolution

```
Identity Business Context
├── firstName
└── bankName

Recipient Context
├── fullName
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

```
Identity Business Context
└── bankName
        ↓
Render PUSH
```

* * *

### IN\_APP Resolution

```
Identity Business Context
├── firstName
└── bankName
        ↓
Render IN_APP
```

* * *

## 8\. Approved Template Content

### EMAIL Source-Controlled Template Path

Recommended:

```
src/
└── modules/
    └── notifications/
        └── seed/
            └── templates/
                └── user-welcome/
                    └── email/
                        └── en-IN.html
```

The supplied EMAIL HTML is the approved source template.

It includes:

```
Responsive email layout

Outlook/MSO compatibility

Preheader

View-in-browser link

InsightBox branding

Registration Complete hero

Success indicator

Account details

Dashboard CTA

What's Next guidance

Security badges

Security confirmation

Support links

Footer metadata
```

The template's preheader says:

```
Your InsightBox account is ready, {{firstName}} —
welcome aboard.
```

### **Approved HTML**

```
<!doctype html>
<html
  lang="en"
  xmlns="http://www.w3.org/1999/xhtml"
  xmlns:v="urn:schemas-microsoft-com:vml"
  xmlns:o="urn:schemas-microsoft-com:office:office"
>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>Welcome to InsightBox</title>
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
      /* Clients that honor <style> (Gmail app, Apple Mail, Outlook.com, most
     mobile clients) get real @media support and a webfont; clients that
     strip <style> (Outlook desktop/Win32) fall back to every inline style
     already present on each element below — nothing in this template
     depends on this block to be readable or on-brand. */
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
    <!-- Preheader: shows next to the subject line in the inbox list, never visible in the opened email -->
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
      Your InsightBox account is ready, {{firstName}} — welcome aboard.
      &#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;&#8203;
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
            <!-- View in browser — sits outside the card, on the light canvas -->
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
                <a href="{{viewInBrowserUrl}}" style="color: #6b7280; text-decoration: underline"
                  >View in browser</a
                >
              </td>
            </tr>

            <!-- One seamless card, stacked sections: dark hero → white body → light badge band → dark footer -->
            <tr>
              <td style="box-shadow: 0 16px 40px rgba(11, 30, 66, 0.16)">
                <table
                  role="presentation"
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                  style="border-collapse: separate; border-radius: 20px; overflow: hidden"
                >
                  <!-- Dark hero: logo lockup -->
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
                        style="background-color: #ffffff; border-radius: 10px"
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
                        Registration Complete
                      </p>
                    </td>
                  </tr>

                  <!-- White body -->
                  <tr>
                    <td
                      class="ib-card-px"
                      align="center"
                      style="background-color: #ffffff; padding: 44px 44px 36px 44px"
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
                        You're All Set, {{firstName}}!
                      </h1>

                      <p
                        style="
                          margin: 0 0 26px 0;
                          font-family: Arial, Helvetica, sans-serif;
                          font-size: 14px;
                          line-height: 22px;
                          color: #374151;
                          max-width: 460px;
                        "
                      >
                        Your <strong>InsightBox</strong> account for
                        <strong>{{bankName}}</strong> is registered and ready to go — password set,
                        identity verified, and two-factor authentication active.
                      </p>

                      <!-- Account details — dark inset, brand-blue border (same visual language as the invitation summary / 2FA code panel) -->
                      <table
                        role="presentation"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                        width="100%"
                        style="
                          background-color: #102a5c;
                          border: 1px solid #2563eb;
                          border-radius: 12px;
                        "
                      >
                        <tr>
                          <td style="padding: 20px 24px">
                            <table
                              role="presentation"
                              width="100%"
                              cellpadding="0"
                              cellspacing="0"
                              border="0"
                            >
                              <tr>
                                <td
                                  style="
                                    padding: 6px 0;
                                    font-family: Arial, Helvetica, sans-serif;
                                    font-size: 12.5px;
                                    color: #93a4c4;
                                  "
                                >
                                  Name
                                </td>
                                <td
                                  align="right"
                                  style="
                                    padding: 6px 0;
                                    font-family: Arial, Helvetica, sans-serif;
                                    font-size: 13px;
                                    font-weight: 700;
                                    color: #ffffff;
                                  "
                                >
                                  {{fullName}}
                                </td>
                              </tr>
                              <tr>
                                <td
                                  colspan="2"
                                  style="
                                    border-top: 1px solid #1c2f57;
                                    font-size: 0;
                                    line-height: 0;
                                  "
                                >
                                  &nbsp;
                                </td>
                              </tr>
                              <tr>
                                <td
                                  style="
                                    padding: 6px 0;
                                    font-family: Arial, Helvetica, sans-serif;
                                    font-size: 12.5px;
                                    color: #93a4c4;
                                  "
                                >
                                  Email
                                </td>
                                <td
                                  align="right"
                                  style="
                                    padding: 6px 0;
                                    font-family: Arial, Helvetica, sans-serif;
                                    font-size: 13px;
                                    font-weight: 700;
                                    color: #ffffff;
                                  "
                                >
                                  {{recipientEmail}}
                                </td>
                              </tr>
                              <tr>
                                <td
                                  colspan="2"
                                  style="
                                    border-top: 1px solid #1c2f57;
                                    font-size: 0;
                                    line-height: 0;
                                  "
                                >
                                  &nbsp;
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>

                      <!-- Primary CTA -->
                      <table
                        role="presentation"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                        style="margin: 28px 0 0 0"
                      >
                        <tr>
                          <td align="center" style="border-radius: 10px; background-color: #2563eb">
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
                              Go to Dashboard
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

                      <!-- What's next -->
                      <table
                        role="presentation"
                        width="100%"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                      >
                        <tr>
                          <td
                            style="
                              padding-bottom: 6px;
                              font-family: Arial, Helvetica, sans-serif;
                              font-size: 11px;
                              font-weight: 700;
                              letter-spacing: 1.5px;
                              color: #6b7280;
                              text-transform: uppercase;
                              text-align: left;
                            "
                          >
                            What's Next
                          </td>
                        </tr>
                        <tr>
                          <td style="padding: 10px 0">
                            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                              <tr>
                                <td width="26" valign="top" style="padding-top: 1px">
                                  <table
                                    role="presentation"
                                    cellpadding="0"
                                    cellspacing="0"
                                    border="0"
                                    style="background-color: #dbeafe; border-radius: 50%"
                                  >
                                    <tr>
                                      <td
                                        width="20"
                                        height="20"
                                        align="center"
                                        valign="middle"
                                        style="
                                          width: 20px;
                                          height: 20px;
                                          font-family: Arial, Helvetica, sans-serif;
                                          font-size: 11px;
                                          font-weight: 700;
                                          color: #2563eb;
                                        "
                                      >
                                        1
                                      </td>
                                    </tr>
                                  </table>
                                </td>
                                <td
                                  style="
                                    padding-left: 10px;
                                    font-family: Arial, Helvetica, sans-serif;
                                    font-size: 13px;
                                    line-height: 19px;
                                    color: #374151;
                                    text-align: left;
                                  "
                                >
                                  Explore your dashboard — deposits, loans, branch performance and
                                  more, all in one view.
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding: 10px 0">
                            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                              <tr>
                                <td width="26" valign="top" style="padding-top: 1px">
                                  <table
                                    role="presentation"
                                    cellpadding="0"
                                    cellspacing="0"
                                    border="0"
                                    style="background-color: #dbeafe; border-radius: 50%"
                                  >
                                    <tr>
                                      <td
                                        width="20"
                                        height="20"
                                        align="center"
                                        valign="middle"
                                        style="
                                          width: 20px;
                                          height: 20px;
                                          font-family: Arial, Helvetica, sans-serif;
                                          font-size: 11px;
                                          font-weight: 700;
                                          color: #2563eb;
                                        "
                                      >
                                        2
                                      </td>
                                    </tr>
                                  </table>
                                </td>
                                <td
                                  style="
                                    padding-left: 10px;
                                    font-family: Arial, Helvetica, sans-serif;
                                    font-size: 13px;
                                    line-height: 19px;
                                    color: #374151;
                                    text-align: left;
                                  "
                                >
                                  Set your default Financial Year and Branch filters so every
                                  dashboard opens exactly where you need it.
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding: 10px 0">
                            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                              <tr>
                                <td width="26" valign="top" style="padding-top: 1px">
                                  <table
                                    role="presentation"
                                    cellpadding="0"
                                    cellspacing="0"
                                    border="0"
                                    style="background-color: #dbeafe; border-radius: 50%"
                                  >
                                    <tr>
                                      <td
                                        width="20"
                                        height="20"
                                        align="center"
                                        valign="middle"
                                        style="
                                          width: 20px;
                                          height: 20px;
                                          font-family: Arial, Helvetica, sans-serif;
                                          font-size: 11px;
                                          font-weight: 700;
                                          color: #2563eb;
                                        "
                                      >
                                        3
                                      </td>
                                    </tr>
                                  </table>
                                </td>
                                <td
                                  style="
                                    padding-left: 10px;
                                    font-family: Arial, Helvetica, sans-serif;
                                    font-size: 13px;
                                    line-height: 19px;
                                    color: #374151;
                                    text-align: left;
                                  "
                                >
                                  Need a different role or branch access? Ask your bank
                                  administrator to update it.
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>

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
                        Welcome aboard,<br />
                        The InsightBox Team
                      </p>
                    </td>
                  </tr>

                  <!-- Light band: trust badges -->
                  <tr>
                    <td
                      align="center"
                      style="
                        background-color: #f7f9fc;
                        border-top: 1px solid #e5e7eb;
                        padding: 20px 24px;
                      "
                    >
                      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                        <tr>
                          <td style="padding: 0 6px">
                            <table
                              role="presentation"
                              cellpadding="0"
                              cellspacing="0"
                              border="0"
                              style="background-color: #102a5c; border-radius: 999px"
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
                              style="background-color: #102a5c; border-radius: 999px"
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
                                  &#9989; Two-Factor Auth Enabled
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <!-- Dark footer -->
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
                      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                        <tr>
                          <td
                            style="
                              font-family: Arial, Helvetica, sans-serif;
                              font-size: 12px;
                              color: #c7d2e8;
                              padding: 0 10px;
                            "
                          >
                            <a href="{{appUrl}}" style="color: #c7d2e8; text-decoration: underline"
                              >Dashboard</a
                            >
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
                            <a href="{{helpUrl}}" style="color: #c7d2e8; text-decoration: underline"
                              >Help Center</a
                            >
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
                              style="color: #c7d2e8; text-decoration: underline"
                              >Contact Support</a
                            >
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
                        This confirms a new InsightBox account was registered with
                        {{recipientEmail}}. If you didn't create this account, contact us
                        immediately at
                        <a
                          href="mailto:{{supportEmail}}"
                          style="color: #93c5fd; text-decoration: underline"
                          >{{supportEmail}}</a
                        >.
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
                        {{appVersion}} &middot; &copy; {{currentYear}} InsightBox &middot;
                        {{bankName}}<br />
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

The supplied HTML should be stored unchanged as the EMAIL seed source unless a later approved copy change is made.

* * *

### PUSH Content

Recommended source-controlled path:

```
src/
└── modules/
    └── notifications/
        └── seed/
            └── templates/
                └── user-welcome/
                    └── push/
                        └── en-IN.txt
```

Content:

```
Title:
Welcome to InsightBox

Body:
Your InsightBox account for {{bankName}} is ready. Open the app to get started.
```

Recommended:

```
content_format = TEXT
short_body_template = NULL
```

* * *

### IN\_APP Content

Recommended source-controlled path:

```
src/
└── modules/
    └── notifications/
        └── seed/
            └── templates/
                └── user-welcome/
                    └── in-app/
                        └── en-IN.txt
```

Content:

```
Title:
You're all set, {{firstName}}!

Body:
Your InsightBox account for {{bankName}} is registered and ready to go. Explore your dashboard to get started.
```

Recommended:

```
content_format = TEXT
short_body_template = NULL
```

* * *

## 9\. TypeScript Seed Definition

Recommended definition:

```
export const USER_WELCOME_TEMPLATE_SEEDS = [
  {
    notificationTypeCode: 'USER_WELCOME',

    channel: 'EMAIL',

    locale: 'en-IN',

    subjectTemplate:
      'Welcome to InsightBox',

    bodyTemplatePath:
      'templates/user-welcome/email/en-IN.html',

    shortBodyTemplate: null,

    requiredPlaceholders: [
      'firstName',
      'fullName',
      'bankName',
      'recipientEmail',
      'appUrl',
      'viewInBrowserUrl',
      'logoUrl',
      'helpUrl',
      'supportEmail',
      'appVersion',
      'currentYear',
      'companyAddress',
    ],

    contentFormat: 'HTML',

    status: 'ACTIVE',
  },

  {
    notificationTypeCode: 'USER_WELCOME',

    channel: 'PUSH',

    locale: 'en-IN',

    subjectTemplate:
      'Welcome to InsightBox',

    bodyTemplate:
      'Your InsightBox account for {{bankName}} is ready. Open the app to get started.',

    shortBodyTemplate: null,

    requiredPlaceholders: [
      'bankName',
    ],

    contentFormat: 'TEXT',

    status: 'ACTIVE',
  },

  {
    notificationTypeCode: 'USER_WELCOME',

    channel: 'IN_APP',

    locale: 'en-IN',

    subjectTemplate:
      "You're all set, {{firstName}}!",

    bodyTemplate:
      'Your InsightBox account for {{bankName}} is registered and ready to go. Explore your dashboard to get started.',

    shortBodyTemplate: null,

    requiredPlaceholders: [
      'firstName',
      'bankName',
    ],

    contentFormat: 'TEXT',

    status: 'ACTIVE',
  },
] as const;
```

Recommended repository layout:

```
src/
└── modules/
    └── notifications/
        └── seed/
            └── templates/
                └── user-welcome/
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

```
USER_WELCOME
    → EXISTS
    → ACTIVE
```

Verify all three parent mappings exist:

```
USER_WELCOME + EMAIL
USER_WELCOME + PUSH
USER_WELCOME + IN_APP
```

and all are:

```
ACTIVE
```

* * *

### Expected Template Count

For this child page:

```
Expected USER_WELCOME Templates = 3
```

Exactly one each for:

```
EMAIL / en-IN

PUSH / en-IN

IN_APP / en-IN
```

* * *

### EMAIL Validation

Verify:

```
subject_template =
Welcome to InsightBox

content_format =
HTML

body_template IS NOT NULL

short_body_template =
NULL
```

Extracted placeholders must exactly match:

```
appUrl
appVersion
bankName
companyAddress
currentYear
firstName
fullName
helpUrl
logoUrl
recipientEmail
supportEmail
viewInBrowserUrl
```

* * *

### PUSH Validation

Verify:

```
subject_template =
Welcome to InsightBox
```

Verify body:

```
Your InsightBox account for {{bankName}} is ready.
Open the app to get started.
```

Verify placeholder set:

```
bankName
```

No unresolved placeholders may remain after rendering.

* * *

### IN\_APP Validation

Verify title:

```
You're all set, {{firstName}}!
```

Verify body:

```
Your InsightBox account for {{bankName}} is registered
and ready to go. Explore your dashboard to get started.
```

Verify placeholder set:

```
firstName
bankName
```

* * *

### Runtime Configuration Validation

Before enabling EMAIL, verify:

```
NOTIFICATION_APP_URL

NOTIFICATION_BRAND_LOGO_URL

NOTIFICATION_HELP_URL

NOTIFICATION_SUPPORT_EMAIL

NOTIFICATION_COMPANY_ADDRESS
```

are configured.

Also verify:

```
viewInBrowserUrl

appVersion

currentYear
```

can be generated/resolved at render time.

* * *

### Dashboard CTA

The EMAIL HTML's primary CTA uses:

```
{{appUrl}}
```

for:

```
Go to Dashboard
```

and the footer also links Dashboard using the same placeholder.

Both must resolve to the approved environment-specific InsightBox application URL.

* * *

### Recipient Information

Verify:

```
fullName
recipientEmail
```

are available through resolved recipient context.

Do not require Identity to duplicate them unless a future Notification request contract explicitly requires those values.

* * *

### Security Assertions

The EMAIL currently states:

```
password set

identity verified

two-factor authentication active
```

and displays:

```
Two-Factor Auth Enabled
```

Therefore `USER_WELCOME` must only be triggered after those onboarding/security steps have genuinely completed.

Do not send this template earlier in the registration flow.

* * *

### Unresolved Placeholder Validation

If any rendered content still contains:

```
{{...}}
```

the corresponding delivery must not be sent.

Example:

```
{{appUrl}}
```

remaining unresolved:

```
EMAIL DELIVERY
    → FAIL BEFORE PROVIDER SEND
```

* * *

## 11\. Security Considerations

### Trigger Timing

This notification represents:

```
Registration Complete
```

and must be triggered only after registration reaches the final successful state.

It should not be emitted merely because:

```
Password was submitted

OTP was generated

OTP was entered

User record exists
```

The onboarding workflow must have fully completed.

* * *

### Account Enumeration / Disclosure

Do not expose additional account/security information in PUSH notifications.

The PUSH intentionally remains concise:

```
Account ready
+
Bank context
+
Open app
```

rather than including:

```
Full name

Email

MFA details

Role

Branch

Security state
```

on a device lock screen.

* * *

### EMAIL Recipient Details

The EMAIL displays:

```
fullName

recipientEmail
```

inside the account-details panel.

This is acceptable because the message is being sent to that resolved recipient, but the data still must not be logged in plaintext as part of seeder/render diagnostics.

* * *

### URLs

Validate:

```
appUrl

viewInBrowserUrl

logoUrl

helpUrl
```

before rendering into HTML attributes.

* * *

### HTML Encoding

Safely encode dynamic values such as:

```
firstName

fullName

bankName

recipientEmail

companyAddress
```

according to HTML context.

* * *

### No Secrets in Seed Content

Do not seed:

```
Password

OTP

Access Token

Refresh Token

Invitation Token

Provider Credential

Actual Recipient Data
```

The template contains no business need to render those values.

* * *

### Security Confirmation Footer

The supplied EMAIL tells the recipient:

```
This confirms a new InsightBox account was registered
with {{recipientEmail}}.

If you didn't create this account, contact us immediately.
```

This should remain because it gives the recipient a clear security-response path for unexpected account creation.

* * *

## 12\. Suggested Seeder Log Output

Starting:

```
[Seeder][Notification][Templates]
USER_WELCOME → Starting
```

EMAIL:

```
[Seeder][Notification][Templates]
USER_WELCOME → EMAIL → en-IN → CREATED
```

PUSH:

```
[Seeder][Notification][Templates]
USER_WELCOME → PUSH → en-IN → CREATED
```

IN\_APP:

```
[Seeder][Notification][Templates]
USER_WELCOME → IN_APP → en-IN → CREATED
```

Completion:

```
[Seeder][Notification][Templates]
USER_WELCOME → Completed

Expected: 3
Created: 3
Updated: 0
Existing: 0
Failed: 0
```

Placeholder mismatch example:

```
[Seeder][Notification][Templates]
USER_WELCOME → EMAIL → en-IN

ERROR:
Template placeholder mismatch

Expected:
appUrl

Detected:
<missing>

Seeder aborted.
```

Do not log:

```
Rendered EMAIL HTML

Full Name

Recipient Email

User ID unnecessarily

Password

OTP

Tokens

Provider Credentials
```

Safe logging:

```
notification_type_code

channel

locale

template ID

placeholder names

seeder action
```

* * *

## 13\. Final Locked Template Records

```
USER_WELCOME
│
├── EMAIL
│   └── en-IN
│       │
│       ├── Subject
│       │   └── Welcome to InsightBox
│       │
│       ├── Content Format
│       │   └── HTML
│       │
│       ├── Business Context
│       │   ├── firstName
│       │   └── bankName
│       │
│       ├── Recipient Context
│       │   ├── fullName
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
│       │   └── Welcome to InsightBox
│       │
│       ├── Body
│       │   └── Your InsightBox account for
│       │       {{bankName}} is ready.
│       │       Open the app to get started.
│       │
│       ├── Required Placeholder
│       │   └── bankName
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
        │   └── You're all set, {{firstName}}!
        │
        ├── Body
        │   └── Your InsightBox account for
        │       {{bankName}} is registered and ready
        │       to go. Explore your dashboard
        │       to get started.
        │
        ├── Required Placeholders
        │   ├── firstName
        │   └── bankName
        │
        ├── Content Format
        │   └── TEXT
        │
        └── Status
            └── ACTIVE
```

The ownership model remains:

```
Identity
    → Confirms Registration Completion
    → Provides firstName
    → Provides bankName
    → Requests USER_WELCOME

Notifications
    → Resolves fullName / recipientEmail
    → Resolves appUrl / branding / support config
    → Resolves rendering context
    → Selects EMAIL / PUSH / IN_APP template
    → Renders
    → Delivers
```

Final database impact:

```
notification_templates

USER_WELCOME + EMAIL  + en-IN
USER_WELCOME + PUSH   + en-IN
USER_WELCOME + IN_APP + en-IN

=
3 ACTIVE template rows
```
