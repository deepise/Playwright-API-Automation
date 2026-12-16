---
pageId: "115834882"
title: "3.7.7.14. Device Revoked Template"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-16T15:52:28.832Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/115834882/3.7.7.14.+Device+Revoked+Template"
parentId: "99483650"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap","3.7.7. Notification Template Data Seeder"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.7.14. Device Revoked Template

**Table of Contents**

Reported implemented in PR #117 (commit `1f1f56e`); seeding, deployment and provider delivery are separate verification stages.

## 1\. Template Identity

| Field | Value |
| --- | --- |
| Notification Type | `DEVICE_REVOKED` |
| Channels | `EMAIL` |
| Locale | `en-IN` |
| Status | `ACTIVE` |
| Mandatory Notification | Yes |
| Schedulable | No |
| Broadcast | No |

## 2\. Final Seed Record

| `notification_type_code` | `channel` | `locale` | `subject_template` | `content_format` | `status` |
| --- | --- | --- | --- | --- | --- |
| `DEVICE_REVOKED` | `EMAIL` | `en-IN` | `A device was removed from your InsightBox account` | `HTML` | `ACTIVE` |

One row is created in `notification_templates`.

## 3\. Purpose

Tells a user that a recognized device was revoked from their account and that the device's sessions were ended. The request is accepted in the revocation transaction, once per committed device transition (Identity 3.5.1.23). It is delivered after commit.

## 4\. Subject / Title

EMAIL subject: `A device was removed from your InsightBox account`

## 5\. Business Placeholders

- `firstName`: supplied by Identity, as for every Identity security template.

- `revokedAt`: a string the producer formats explicitly in UTC (for example `15 Oct 2026, 10:42 UTC`). It is the revocation event time, not the delivery time.

## 6\. Template-Specific Placeholders

EMAIL: firstName, revokedAt, recipientEmail, logoUrl, appUrl, supportEmail, appVersion, currentYear, companyAddress.

## 7\. Placeholder Ownership

- Identity: firstName, revokedAt.

- Recipient context (Notifications): recipientEmail.

- Notification runtime configuration: logoUrl, supportEmail, companyAddress, appUrl.

- Rendering: appVersion; currentYear (UTC year at render time).

## 8\. Approved Template Content

Source-controlled path: `src/modules/notifications/seed/templates/device-revoked/email/en-IN.html`. The full body is in Appendix A. It has no descriptive comments; Outlook conditional markup is retained because template content ships verbatim.

## 9\. TypeScript Seed Definition

```
{
  typeCode: 'DEVICE_REVOKED',
  channel: 'EMAIL',
  locale: 'en-IN',
  subjectTemplate: 'A device was removed from your InsightBox account',
  bodyTemplatePath: 'device-revoked/email/en-IN.html',
  shortBodyTemplate: null,
  requiredPlaceholders: [
    'firstName',
    'revokedAt',
    'recipientEmail',
    'logoUrl',
    'appUrl',
    'supportEmail',
    'appVersion',
    'currentYear',
    'companyAddress',
  ],
  contentFormat: 'HTML',
}
```

## 10\. Validation Rules

- The parent type and the DEVICE\_REVOKED/EMAIL mapping exist and are ACTIVE.

- Expected DEVICE\_REVOKED templates = 1.

- The placeholders extracted from subject and body equal the declared set.

- The HTML parses, and no placeholder is left unresolved after a test render.

- `revokedAt` is non-blank and ends with `UTC`.

- The only CTA URL is `{{appUrl}}`; images use `{{logoUrl}}`.

- The body contains the exact sentence "If you did not make this change, reset your password and contact support."

## 11\. Security Considerations

- A mandatory security notification. It is accepted inside the revocation transaction and delivered after commit. A provider failure never undoes the revocation.

- No token, raw clientDeviceId, IP address, exact location or device fingerprint.

- No encryption badge or unsubstantiated encryption claim. The existing Two-Factor Auth footer badge is retained.

- Text placeholders are HTML-encoded and URL placeholders validated.

- Anti-phishing guidance; the email never asks for the password.

## 12\. Suggested Seeder Log Output

`[Seeder][Notification][Templates] DEVICE_REVOKED → EMAIL → en-IN → CREATED`

## 13\. Final Locked Template Record

`DEVICE_REVOKED / EMAIL / en-IN`, HTML, ACTIVE.

### Appendix A — complete EMAIL body (`device-revoked/email/en-IN.html`)

Derived from the repository's `security-alert/email/en-IN.html`. Changes from that file:

- The "256-bit Encrypted" badge is removed. The remaining footer badge strip keeps only the Two-Factor Auth badge, which describes the real login MFA.

- There is no "Wasn't you? Act now" text.

- The exact approved sentences are used.

- The bank-specific wording is removed.

- The footer says "addressed to" rather than "sent to".

The `<!--[if mso]>` block is Outlook conditional markup that the existing templates already use. It is not a descriptive comment.

```html
<!doctype html>
<html
  lang="en"
  xmlns="http://www.w3.org/1999/xhtml"
  xmlns:v="urn:schemas-microsoft-com:vml"
  xmlns:o="urn:schemas-microsoft-com:office:office"

  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />

    <title>A Device Was Removed From Your InsightBox Account</title>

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
      A recognized device was removed from your InsightBox account on {{revokedAt}}.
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
                        Device Removed
                      </p>
                    </td>
                  </tr>

                  <tr>
                    <td
                      class="ib-card-px"
                      align="center"
                      style="background-color: #ffffff; padding: 44px 44px 36px 44px"
                    >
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
                              background-color: #fef3c7;
                              font-family: Arial, Helvetica, sans-serif;
                              font-size: 26px;
                              line-height: 56px;
                            "
                          >
                            &#128274;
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
                        A Device Was Removed From Your Account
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
                        Hi {{firstName}},
                      </p>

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
                        A recognized device was removed from your InsightBox account on
                        {{revokedAt}}. Sessions associated with that device have been ended.
                      </p>

                      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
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
                            If you did not make this change, reset your password and contact
                            support.
                            <br />
                            Support:
                            <a
                              href="mailto:{{supportEmail}}"
                              style="color: #dc2626; text-decoration: underline; font-weight: 700"
                            >
                              {{supportEmail}}
                            </a>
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
                        Never share your password with anyone, including anyone claiming to be from
                        InsightBox — we will never ask you for it.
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
                                  &#128737; Two-Factor Auth
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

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
                            <a href="{{appUrl}}" style="color: #c7d2e8; text-decoration: underline">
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
                              href="mailto:{{supportEmail}}"
                              style="color: #c7d2e8; text-decoration: underline"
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
                        This automated security notification was addressed to {{recipientEmail}} —
                        please do not reply to this email.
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
                        {{appVersion}} &middot; &copy; {{currentYear}} InsightBox<br />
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

Placeholders used (exactly the declared set): appUrl, appVersion, companyAddress, currentYear, firstName, logoUrl, recipientEmail, revokedAt, supportEmail.
