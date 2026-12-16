---
pageId: "138379334"
title: "3.7.7.15. Sales Payment Details Template"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-31T21:06:57.433Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138379334/3.7.7.15.+Sales+Payment+Details+Template"
parentId: "99483650"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap","3.7.7. Notification Template Data Seeder"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.7.15. Sales Payment Details Template

**Approved — My Page release, PO designs and rulings of 2026-10-31 and 2026-11-01 (docs/decisions/2026-10-31-my-page.md M14, C13, C18; ADR-0064). Implemented on local branch feat/my-page; local validation only. GitHub CI, deployed seeding and real-provider delivery are unverified.**

## 1\. Template Identity

| Field | Value |
| --- | --- |
| Notification Type | `SALES_PAYMENT_DETAILS` (Sales Payment Details) |
| Channels | `EMAIL` only |
| Locale | `en-IN` |
| Status | `ACTIVE` |
| Category / priority | TRANSACTIONAL; default and maximum priority NORMAL |
| Mandatory Notification | Yes (type and EMAIL mapping both mandatory: its recipient has no preferences) |
| External recipients | Yes: `allows_external_recipients = 1`; the only recipient is an `EXTERNAL_EMAIL` audience |
| Schedulable | No |
| Broadcast | No |

## 2\. Final Seed Record

| `notification_type_code` | `channel` | `locale` | `subject_template` | `content_format` | `status` |
| --- | --- | --- | --- | --- | --- |
| `SALES_PAYMENT_DETAILS` | `EMAIL` | `en-IN` | `Payment details for your InsightBox subscription` | `HTML` | `ACTIVE` |

One row is created in `notification_templates`, with a plain-text short body as the alternative part (section 8).

## 3\. Purpose

Emails a bank's primary or secondary contact, who is not a platform user, the organisation's legal name, bank details and the bank name, so the bank can pay for its InsightBox subscription. Sales CRM requests it from Send Payment Details (3.5.11.23) inside the target's transaction, to one `EXTERNAL_EMAIL` audience; it is delivered after commit. It is the first notification type flagged for external recipients (3.5.9.9).

## 4\. Subject / Title

EMAIL subject: `Payment details for your InsightBox subscription`

## 5\. Business Placeholders (supplied by Sales CRM)

- `contactName`: the recipient contact's name (primary or secondary, as chosen).

- `bankName`: the prospect bank's name; `referenceCode`: the bank's tenant code.

- `legalName`, `beneficiaryName`, `orgBankName`, `branch`, `accountNumber`, `ifscCode`, `accountType` (`CURRENT` or `SAVINGS`): the organisation's bank details, from Organisation Details (3.5.11.25 and 3.5.11.26).

- `cin`, `gstin`, `pan`, `registeredAddress`, `billingContactName`, `billingEmail`, `billingPhone`: the organisation's registration and billing details.

- `senderName` (the acting user's display name) and `senderPosition` (their business position label, for example Sales Executive).

An optional organisation value that is not set is sent as an em dash (U+2014) and nothing else; a required one is sent as stored. The organisation's own support email is never sent.

## 6\. Template-Specific Placeholders

EMAIL (25 declared): contactName, bankName, referenceCode, legalName, beneficiaryName, orgBankName, branch, accountNumber, ifscCode, accountType, cin, gstin, pan, registeredAddress, billingContactName, billingEmail, billingPhone, senderName, senderPosition (the 19 business names) and supportEmail, recipientEmail, logoUrl, appVersion, currentYear, companyAddress (platform-filled). The repository declares exactly this list; the template has no appUrl.

## 7\. Placeholder Ownership

- Sales CRM: the 19 business placeholders of section 5 (the type's required variables).

- Recipient context (Notifications): recipientEmail, the external address.

- Notification runtime configuration: logoUrl, supportEmail (the platform's, never the organisation's), companyAddress.

- Rendering: appVersion; currentYear.

## 8\. Approved Template Content

Source-controlled paths: `src/modules/notifications/seed/templates/sales-payment-details/email/en-IN.html` (the PO's finished HTML design, which replaced the earlier draft) and the plain-text short body declared in `system-notification-template-catalogue.ts`. Neither carries a header or descriptive comment, because template content ships verbatim; Outlook conditional markup is retained. The short body reads: greeting by contact name; "Payment details from {{legalName}} for {{bankName}} (reference {{referenceCode}})"; beneficiary name, bank, branch, account number, IFSC code and account type; billing contact; CIN, GSTIN, PAN and registered address; "Questions about this payment? Write to {{supportEmail}}."; and the sender's name and position.

## 9\. Validation Rules

- The parent type and the SALES\_PAYMENT\_DETAILS/EMAIL mapping exist and are ACTIVE; expected templates for the type = 1.

- The placeholders extracted from the subject, body and short body equal the declared set.

- The HTML parses; no literal email address, token or six-digit code, and no ordinary HTML comment, is present.

- A request for this type must use only `EXTERNAL_EMAIL` audiences and only the EMAIL channel; anything else is refused with 6010 (Notifications internal contract, "External recipient not allowed").

- Idempotency key: `sales-payment:<targetId>:<recipient>:<sequence>`, where the sequence is the count of the target's PAYMENT\_SENT events for that recipient plus one.

## 10\. Security Considerations

- The generated email contains no secret and no link that authenticates. It does contain the organisation's bank details, which the recipient needs to pay.

- The recipient's address is kept in the notification recipient and delivery rows like any other destination; it stays out of logs, Audit and metric labels. The account number is masked in logs and Audit.

- No user preferences, push or in-app delivery apply to an external recipient.

- Text placeholders are HTML-encoded.

## 11\. Final Locked Template Record

`SALES_PAYMENT_DETAILS / EMAIL / en-IN`, HTML, ACTIVE.

## Change note (2026-11-01, My Page)

New page. Created with the My Page release; the HTML body is not reproduced here (see section 8).
