---
pageId: "85327884"
title: "3.6.9.10. Notification Attachments"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-09-24T09:24:35.145Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/85327884/3.6.9.10.+Notification+Attachments"
parentId: "84279297"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.9. Notification"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.9.10. Notification Attachments

|  |
| --- |

# Entity: `notification_attachments`

# 1\. Entity Name

`notification_attachments`

* * *

# 2\. Purpose

The `notification_attachments` entity stores attachment metadata and references associated with a concrete notification.

It answers:

```text
WHICH files are associated with this notification?

WHERE are those files stored?

HOW should the notification delivery pipeline access them?
```

Attachments are planned for:

```
Phase 2
```

but the data model should provide the capability now so that the Notifications schema does not need structural redesign later.

Typical future use cases include:

```
Report PDF attached to REPORT_READY email

Statement or generated document attached to an operational notification

Approval-related supporting document

Exported report attached to a scheduled notification
```

The entity stores:

```
Metadata

Storage reference

File classification

Lifecycle information
```

It does **not** store:

```
Binary file content
```

inside SQL.

Conceptually:

```
notifications
        │
        │ 1:N
        ▼
notification_attachments
        ↓
Blob Storage / Document Storage
```

The actual binary file remains in the platform-approved object/file storage.

* * *

# 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `notification_attachment_id` | `UNIQUEIDENTIFIER` | — | Yes | No | No | Yes | No | `NEWSEQUENTIALID()` | Internal identifier for the attachment metadata record |
| `notification_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes | No | No | — | References `notifications.notification_id` |
| `storage_provider` | `NVARCHAR` | 30 | No | No | No | No | No | `AZURE_BLOB` | Storage mechanism used for the attachment |
| `storage_reference` | `NVARCHAR` | 1000 | No | No | No | No | No | — | Internal storage reference/path/key used to retrieve the file |
| `file_name` | `NVARCHAR` | 255 | No | No | No | No | No | — | File name presented to the recipient |
| `content_type` | `NVARCHAR` | 150 | No | No | No | No | No | — | MIME/content type of the attachment |
| `file_size_bytes` | `BIGINT` | — | No | No | No | No | No | — | Attachment size in bytes |
| `checksum_algorithm` | `NVARCHAR` | 20 | No | No | No | No | Yes | `NULL` | Checksum algorithm used for integrity validation |
| `checksum_value` | `NVARCHAR` | 256 | No | No | No | No | Yes | `NULL` | File checksum/hash value |
| `attachment_type` | `NVARCHAR` | 30 | No | No | No | No | No | `FILE` | Logical attachment type |
| `is_inline` | `BIT` | — | No | No | No | No | No | `0` | Indicates whether attachment is intended for inline rendering where supported |
| `content_id` | `NVARCHAR` | 255 | No | No | No | No | Yes | `NULL` | Content ID used for inline email assets where supported |
| `status` | `NVARCHAR` | 20 | No | No | No | No | No | `ACTIVE` | Attachment lifecycle status |
| `expires_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | Optional UTC timestamp after which the attachment should no longer be used |
| `created_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC creation timestamp |
| `created_by` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Actor responsible for associating the attachment |
| `updated_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC timestamp of latest modification |
| `updated_by` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Actor responsible for latest modification |
| `row_version` | `ROWVERSION` | — | No | No | No | No | No | Auto | Optimistic concurrency token |

`*` `created_by` / `updated_by` may reference Identity `users.user_id` logically or through the standard platform actor-reference convention.

* * *

# 4\. Example Records

| Notification | File Name | Content Type | Size | Storage Provider | Inline | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `REPORT_READY` | `monthly-performance-report.pdf` | `application/pdf` | 1048576 | `AZURE_BLOB` | 0 | `ACTIVE` |
| `APPROVAL_REQUESTED` | `supporting-document.pdf` | `application/pdf` | 524288 | `AZURE_BLOB` | 0 | `ACTIVE` |
| `USER_WELCOME` | `company-logo.png` | `image/png` | 24576 | `AZURE_BLOB` | 1 | `ACTIVE` |

* * *

# 5\. Storage Model

The actual file must remain outside SQL.

Preferred model:

```
notification_attachments
        ↓
storage_reference
        ↓
Azure Blob Storage
```

Example:

```
storage_reference =
notifications/2026/09/N100/monthly-performance-report.pdf
```

The SQL entity stores only the metadata needed to:

```
Locate the file

Validate the file

Determine attachment behavior

Apply lifecycle/security policy
```

* * *

# 6\. Do Not Store Binary Content in SQL

Avoid columns such as:

```
VARBINARY(MAX)
```

for notification attachment files.

Reasons:

```
SQL growth

Backup size

Database I/O

Poor fit for large binary objects

Harder storage lifecycle management
```

Binary content belongs in:

```
Blob / Object Storage
```

while SQL stores metadata and references.

* * *

# 7\. Storage Provider

Initial value:

```
AZURE_BLOB
```

The value should use a Notification/shared storage-provider constant.

Future implementation could support another approved storage mechanism without changing attachment semantics.

The provider value represents:

```
Where the binary resides
```

not:

```
How the notification itself is delivered
```

* * *

# 8\. Storage Reference

`storage_reference` should contain an internal storage locator.

Examples:

```
Blob path

Blob key

Document-storage object identifier
```

It should **not** store a long-lived publicly accessible URL.

Avoid:

```
https://storage.example.com/container/file.pdf?permanent-public-token=...
```

Preferred:

```
notifications/2026/09/N100/report.pdf
```

The application resolves secure access when required.

* * *

# 9\. Secure File Access

Attachments must not rely on permanently public blob access.

Conceptually:

```
Notification Worker
        ↓
storage_reference
        ↓
Storage Service
        ↓
Authorized file retrieval / short-lived access
```

If a temporary signed URL is needed:

```
Generate it at runtime
```

rather than persisting it as the authoritative storage reference.

* * *

# 10\. File Name

`file_name` stores the user-visible attachment name.

Example:

```
monthly-performance-report.pdf
```

The user-visible file name does not need to match the underlying blob key.

Example:

```
Blob:
notifications/N100/6c0324e8-f7aa-4b75.pdf

Visible Filename:
monthly-performance-report.pdf
```

This allows storage naming and user-facing presentation to remain independent.

* * *

# 11\. Content Type

`content_type` stores the validated MIME type.

Examples:

```
application/pdf

image/png

image/jpeg

text/csv

application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
```

Only approved content types should be accepted.

Do not trust a caller-provided MIME type without validation when the attachment originates from uploaded/untrusted content.

* * *

# 12\. File Size

`file_size_bytes` preserves the attachment size.

This supports:

```
Provider attachment limits

Request validation

Operational monitoring

Security controls
```

Example:

```
Azure ACS attachment limit
```

should be validated before provider submission according to current provider/runtime configuration.

The maximum should be configuration-driven.

* * *

# 13\. Checksum

Optional checksum fields:

```
checksum_algorithm

checksum_value
```

support file integrity validation.

Recommended future algorithm:

```
SHA-256
```

Conceptually:

```
Stored file
        ↓
Compute checksum
        ↓
Compare with notification_attachments.checksum_value
```

Useful when:

```
File generated by another module

File remains in storage before scheduled delivery

Attachment is retrieved later
```

* * *

# 14\. Attachment Type

Initial value:

```
FILE
```

Future values could include:

```
FILE

INLINE_ASSET
```

if the distinction becomes useful.

For Phase 1/2, `is_inline` may already provide sufficient separation.

The exact constant set can be finalized when Notification module constants are defined.

* * *

# 15\. Inline Attachments

`is_inline = 1` identifies attachments intended to be embedded inside content rather than shown as normal downloadable attachments.

Typical example:

```
Email logo

Embedded image
```

When:

```
is_inline = 1
```

`content_id` should normally be present.

Example:

```
content_id = bank-logo
```

EMAIL HTML may reference:

```
<img src="cid:bank-logo" />
```

Support depends on the email provider capability.

* * *

# 16\. Regular Attachments

For:

```
is_inline = 0
```

the file is treated as a normal attachment.

Example:

```
REPORT_READY
    ↓
monthly-performance-report.pdf
```

The recipient sees the file as a normal attachment where the channel supports attachments.

* * *

# 17\. Channel Applicability

Not every delivery channel supports file attachments.

Initial expected behavior:

```
EMAIL
    → Supported in Phase 2

PUSH
    → File attachment not directly delivered

IN_APP
    → File may be represented through navigation/download metadata rather than binary attachment
```

Future channels:

```
WHATSAPP
SMS
```

may have provider-specific attachment/media capabilities.

The attachment entity remains channel-neutral.

Channel/provider services decide how to use the attachment.

* * *

# 18\. EMAIL Attachment Flow

Future Phase 2 flow:

```
Notification
        ↓
notification_attachments
        ↓
EMAIL Delivery
        ↓
Storage Service
        ↓
Retrieve approved attachment
        ↓
Azure ACS
        ↓
Send email with attachment
```

The calling module does not interact directly with Azure ACS attachment APIs.

* * *

# 19\. PUSH Attachment Behavior

For PUSH, large binary attachments should not be sent as part of the push payload.

Instead:

```
PUSH
    → title/body
    → navigation target
```

The target application page may expose the related document after the user opens the notification.

Therefore:

```
notification_attachment
```

may still exist on the parent notification, but PUSH delivery does not necessarily consume the binary file.

* * *

# 20\. IN\_APP Attachment Behavior

For IN\_APP notifications, the frontend may receive attachment metadata or navigate to the associated business resource.

Example:

```
REPORT_READY
        ↓
IN_APP Notification
        ↓
User clicks
        ↓
Report details/download page
```

Direct attachment rendering/download through the notification center should only be introduced where explicitly required.

* * *

# 21\. Multiple Attachments

One notification may have:

```
0..N
```

attachments.

Example:

```
APPROVAL_REQUESTED

Attachment 1:
proposal.pdf

Attachment 2:
financial-analysis.xlsx

Attachment 3:
supporting-image.png
```

Relationship:

```
notifications
        │
        │ 1:N
        ▼
notification_attachments
```

* * *

# 22\. Attachment Association

Attachments belong to the logical notification, not one individual recipient.

Example:

```
REPORT_READY
Audience = BANK_A Directors
Attachment = monthly-report.pdf
```

All eligible EMAIL recipients can consume the same attachment reference.

Do not create:

```
one attachment row per recipient
```

unless recipient-specific attachment content is introduced as a future requirement.

* * *

# 23\. Recipient-Specific Attachments

Recipient-specific attachments are **not part of the current model**.

Example:

```
U100 receives Report A

U200 receives Report B
```

would represent a different semantic requirement.

If required later, it should be explicitly modeled rather than overloading this entity.

Current attachments are:

```
Notification-level attachments
```

* * *

# 24\. Scheduled Notifications

For a scheduled notification, the attachment may exist in storage before actual delivery.

Example:

```
Monday:
Notification scheduled for Friday

Attachment stored Monday
```

Friday:

```
Validate attachment exists

Validate not expired

Validate size/type

Retrieve

Deliver
```

The platform must not assume that a storage reference valid on Monday remains valid on Friday without validation.

* * *

# 25\. Attachment Expiry

`expires_at` optionally prevents attachment use after a defined timestamp.

Example:

```
Notification expires:
30 September

Attachment expires:
30 September
```

Before provider delivery:

```
current UTC < attachment.expires_at
```

must hold if an expiry exists.

If attachment has expired:

```
Do not silently attach stale content
```

The delivery policy must decide whether to:

```
Fail the channel delivery

Send without optional attachment

Cancel delivery
```

according to the attachment's future mandatory/optional policy.

For now, attachments should generally be treated as required when explicitly associated unless otherwise designed later.

* * *

# 26\. Attachment Status

Initial values:

```
ACTIVE

INACTIVE

EXPIRED
```

## `ACTIVE`

Attachment may currently be used.

* * *

## `INACTIVE`

Attachment reference remains historically available but should not be used for future delivery.

* * *

## `EXPIRED`

Attachment is no longer eligible for use because its expiry policy was reached.

No hard deletion is implied solely by this status.

* * *

# 27\. File Validation

Before accepting an attachment, validate:

```
Storage reference exists

File name is valid

Content type is allowed

File size is within limits

Checksum is valid where required

File is not expired

File passed malware/security validation where applicable
```

Malware scanning can be introduced through the platform file-storage/security capability.

Notifications should not implement its own malware-scanning engine.

* * *

# 28\. Attachment Security

Attachments can contain sensitive bank/business data.

Security requirements may include:

```
Private Blob Storage

Encryption at rest

Short-lived access

Authorization before retrieval

Content-type validation

Size validation

Malware scanning

Audit where required
```

Do not make a file publicly accessible merely because it is attached to a notification.

* * *

# 29\. Attachment Authorization

Receiving a notification should not automatically imply unrestricted permanent access to an underlying business document.

Example:

```
Report attached / linked
```

If the document remains governed by business Authorization:

```
User clicks notification
        ↓
Backend Authorization
        ↓
Allow / Deny document access
```

Notifications must not bypass the owning module's authorization policy.

This is especially relevant where the notification provides a link rather than physically attaching the file to an email.

* * *

# 30\. Attachment Ownership Boundary

Notifications owns:

```
Association between notification and attachment

Attachment metadata needed for notification processing
```

It does not necessarily own:

```
Original business document
```

Example:

```
Reporting Module
    → owns generated report

Blob Storage
    → stores report

Notifications
    → stores reference required to deliver it
```

Deleting a Notification attachment reference must not automatically delete the authoritative business document unless an explicit ownership policy says so.

* * *

# 31\. Storage Lifecycle

A storage reference may point to:

```
Notifications-owned temporary object

or

External business-owned object
```

This distinction should eventually be reflected through storage/ownership metadata if cleanup semantics differ.

For the current model, storage deletion should be performed only through a defined storage lifecycle service rather than direct SQL cleanup assumptions.

* * *

# 32\. Attachment Snapshot Principle

The attachment metadata should describe the file intended for the notification at creation/delivery time.

If the underlying business document can later change, consider using:

```
Immutable blob/object version
```

or:

```
Version-specific storage reference
```

so a historical notification does not unexpectedly point to modified content.

* * *

# 33\. Attachment Provider Independence

The entity must not contain email-provider-specific attachment identifiers.

Avoid:

```
acs_attachment_id
```

The model should remain:

```
Storage Reference
        ↓
Notification Provider Adapter
        ↓
Provider-Specific Attachment Conversion
```

This supports future replacement of Azure ACS without changing the business data model.

* * *

# 34\. Attachment Retention

Attachment metadata should follow the parent notification's applicable retention policy unless a stricter file-security policy applies.

The binary object's retention may differ.

Example:

```
notification_attachment metadata
    → retained with notification

temporary notification-owned blob
    → deleted after configured period
```

Storage cleanup should be managed separately from:

```
notification_delivery_attempts
```

30-day retention.

* * *

# 35\. Relationship With Delivery Attempts

Attachment metadata belongs to:

```
notification
```

not:

```
notification_delivery_attempt
```

Do not duplicate attachment metadata for every:

```
Recipient

Channel

Retry
```

Example:

```
One attachment
        ↓
100 EMAIL recipients
        ↓
100 delivery attempts
```

still uses:

```
one notification_attachment record
```

for that file.

* * *

# 36\. Constraints

## Parent Notification Required

Every attachment must reference:

```
notifications.notification_id
```

* * *

## Storage Reference Required

Require:

```
storage_reference IS NOT NULL
```

* * *

## File Name Required

Require:

```
file_name IS NOT NULL
```

* * *

## Content Type Required

Require:

```
content_type IS NOT NULL
```

* * *

## File Size

Require:

```
file_size_bytes > 0
```

* * *

## Inline Content ID

When:

```
is_inline = 1
```

require:

```
content_id IS NOT NULL
```

where the selected delivery provider/channel requires CID-based inline assets.

* * *

## Checksum Pair

If:

```
checksum_algorithm IS NOT NULL
```

then:

```
checksum_value IS NOT NULL
```

and vice versa.

* * *

## Controlled Storage Provider

`storage_provider` must contain a supported storage-provider value.

Initial:

```
AZURE_BLOB
```

* * *

## Controlled Status

`status` must contain a supported Notification attachment status.

Initial values:

```
ACTIVE

INACTIVE

EXPIRED
```

* * *

# 37\. Uniqueness

The same physical file may potentially be associated with a notification only once.

A practical uniqueness rule may be:

```
notification_id
+
storage_reference
```

Recommended:

```
UNIQUE (
    notification_id,
    storage_reference
)
```

This prevents accidental duplicate association of the same object.

It still permits:

```
Same storage object
```

to be associated with another notification where valid.

* * *

# 38\. Recommended Indexes

## Notification Attachment Lookup

```
CREATE INDEX IX_notification_attachments_notification
ON notification_attachments(
    notification_id,
    status
);
```

Purpose:

```
Load active attachments for notification processing
```

* * *

## Unique Notification / Storage Reference

```
CREATE UNIQUE INDEX UX_notification_attachments_notification_storage
ON notification_attachments(
    notification_id,
    storage_reference
);
```

Purpose:

```
Prevent duplicate file association
```

* * *

## Expiry Lookup

```
CREATE INDEX IX_notification_attachments_status_expires
ON notification_attachments(
    status,
    expires_at
);
```

Purpose:

```
Find attachments eligible for expiry processing
```

* * *

## Storage Reference Lookup

Where operational/support workflows require it:

```
CREATE INDEX IX_notification_attachments_storage_reference
ON notification_attachments(
    storage_reference
);
```

Useful for:

```
Storage cleanup investigation

Document correlation

Operational troubleshooting
```

* * *

# 39\. Relationships

Parent:

```
notifications
        │
        │ 1:N
        ▼
notification_attachments
```

Runtime use:

```
notification_attachments
        ↓
Storage Service
        ↓
Provider Adapter / Application Navigation
```

Overall:

```
notifications
    │
    ├── notification_audiences
    ├── notification_recipients
    └── notification_attachments
              ↓
         Blob Storage
```

* * *

# 40\. REPORT\_READY Example

Reporting generates:

```
monthly-performance-report.pdf
```

Storage:

```
Azure Blob Storage
```

Notification request:

```
REPORT_READY
```

Attachment:

```
storage_provider = AZURE_BLOB

storage_reference =
reports/R500/monthly-performance-report-v1.pdf

file_name =
monthly-performance-report.pdf

content_type =
application/pdf

file_size_bytes =
1048576
```

EMAIL delivery in Phase 2:

```
Notifications
        ↓
Load attachment
        ↓
Retrieve blob securely
        ↓
Azure ACS
        ↓
Send attachment
```

* * *

# 41\. Inline Email Asset Example

Notification:

```
USER_WELCOME
```

Attachment:

```
file_name = logo.png

content_type = image/png

is_inline = true

content_id = bank-logo
```

Template:

```
<img src="cid:bank-logo" />
```

The actual provider-specific mapping from:

```
content_id
```

to the ACS email request belongs in the provider adapter.

* * *

# 42\. Future SMS Behavior

SMS generally does not directly use binary file attachments.

A notification with attachments may still send:

```
SMS
    → text + secure link
```

rather than binary attachment.

The attachment entity remains unchanged.

* * *

# 43\. Future WhatsApp Behavior

WhatsApp may support document/media delivery depending on future provider capabilities.

The provider adapter can consume:

```
notification_attachments
```

without adding a WhatsApp-specific attachment table.

This preserves channel extensibility.

* * *

# 44\. Audit Requirements

Attachment association/configuration changes may be auditable.

Examples:

```
Attachment associated

Attachment removed/inactivated

Attachment expired

Storage reference changed

Inline attachment added
```

Audit context may include:

```
notification_id

notification_attachment_id

file_name

content_type

actor

timestamp
```

Do not publish file binary content into Audit.

* * *

# 45\. Security / Data Classification

This entity may contain:

```
File names

Storage locations

Content types

File sizes

Checksums
```

These values may reveal business context.

The underlying attachment may contain:

```
Confidential Banking Data

PII

Internal Reports

Operational Documents
```

Therefore:

```
Storage access must remain private

Logs must not expose secure URLs

Provider credentials must never be persisted here
```

* * *

# 46\. Developer Guidelines

## 46.1 Do Not Store Binary Data in SQL

Use Blob/Object Storage.

* * *

## 46.2 Do Not Store Permanent Public URLs

Persist internal storage references.

Generate secure temporary access when needed.

* * *

## 46.3 Do Not Trust File Extension Alone

Validate:

```
Content Type

File Signature where applicable

Configured file policy
```

* * *

## 46.4 Enforce File Size Limits

Validate before notification dispatch.

Limits should be runtime configurable.

* * *

## 46.5 Keep Attachment Metadata Notification-Level

Do not duplicate attachment rows per recipient/channel/retry.

* * *

## 46.6 Do Not Bypass Document Authorization

A notification link to a document must still respect the owning module's Authorization rules.

* * *

## 46.7 Keep Provider Logic Out of the Entity

Provider adapters translate generic attachment metadata into provider-specific requests.

* * *

## 46.8 Validate Attachment Before Every Delayed Delivery

For scheduled notifications, verify:

```
Exists

ACTIVE

Not expired

Accessible

Valid
```

before use.

* * *

## 46.9 Use Immutable / Versioned Storage References Where Required

Historical notifications should not unexpectedly point to changed document content.

* * *

## 46.10 Do Not Hard-Delete Attachment Metadata Without Retention Policy

Use lifecycle status and configured cleanup.

* * *

## 46.11 Keep Sensitive Information Out of File Names

Avoid names such as:

```
customer-pan-number-report.pdf
```

where unnecessary.

File naming should follow platform security/privacy standards.

* * *

## 46.12 Keep Future Channels Generic

SMS and WhatsApp must reuse the same attachment model where their provider capabilities require media/document references.

Do not create:

```
sms_attachments

whatsapp_attachments
```

tables.

* * *

# 47\. Entity Summary

```
Entity:
notification_attachments

Purpose:
Stores metadata and secure storage references for files associated with a notification

Store:
SQL Metadata + External Object Storage for Binary

Ownership:
Notifications Module

Parent:
notifications

Attachment Support:
Provisioned now

Provider Delivery:
Phase 2

Binary Stored in SQL:
No

Initial Storage:
Azure Blob Storage

Supports Multiple Attachments:
Yes

Supports Inline Email Assets:
Yes

Supports Checksums:
Yes

Supports Expiry:
Yes

Supports Future SMS:
Through link/provider capability

Supports Future WhatsApp:
Yes, through provider capability

Recipient Specific:
No

Channel Specific:
No

Provider Specific:
No

Contains Provider Credentials:
No
```

The key separation is:

```
Notification
        ↓
Defines the communication occurrence

Notification Attachment
        ↓
Defines WHICH file is associated

Storage Service
        ↓
Owns/retrieves binary content

Delivery Provider
        ↓
Decides HOW the attachment can be delivered
through a particular channel
```
