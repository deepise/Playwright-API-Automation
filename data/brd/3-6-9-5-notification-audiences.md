---
pageId: "85262339"
title: "3.6.9.5. Notification Audiences"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-31T21:57:15.177Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/85262339/3.6.9.5.+Notification+Audiences"
parentId: "84279297"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.9. Notification"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.9.5. Notification Audiences

|  |
| --- |

# Entity: `notification_audiences`

# 1\. Entity Name

`notification_audiences`

* * *

# 2\. Purpose

The `notification_audiences` entity defines the intended audience for a concrete notification.

It answers:

```text
WHO should this notification target conceptually?
```

Supported audience types include:

```
USER
MULTIPLE_USERS (request concept only)
ROLE
TENANT
REGION
BRANCH
ALL_USERS
EXTERNAL_EMAIL
```

The audience definition is preserved even though actual recipients are resolved later at send time.

Conceptually:

```
notifications
        ↓
notification_audiences
        ↓
Defines intended audience
        ↓
Recipient Resolution
        ↓
notification_recipients
```

Example:

```
Notification:
SYSTEM_MAINTENANCE

Audience:
ALL_USERS

        ↓ Send Time

Resolve all currently eligible users

        ↓

notification_recipients
```

Another example:

```
Notification:
REPORT_READY

Audience:
TENANT = BANK_A

        ↓ Send Time

Resolve current users belonging to BANK_A

        ↓

notification_recipients
```

This separation preserves:

```
Audience Intent
        ≠
Resolved Recipients
```

which is especially important for:

```
Scheduled Notifications

Role-Based Notifications

Tenant / Region / Branch Notifications

Broadcast Notifications
```

* * *

# 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `notification_audience_id` | `UNIQUEIDENTIFIER` | — | Yes | No | No | Yes | No | `NEWSEQUENTIALID()` | Internal identifier for the notification audience |
| `notification_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes | No | No | — | References `notifications.notification_id` |
| audience\_type | NVARCHAR | 30 | No | No | No | No | No | — | Defines the kind of audience selector: USER, ROLE, TENANT, REGION, BRANCH, ALL\_USERS or EXTERNAL\_EMAIL (CK\_notification\_audiences\_audience\_type) |
| `target_user_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Target user when audience type is `USER` |
| `target_role_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Target Authorization role when audience type is `ROLE` |
| `target_tenant_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Target tenant when audience type is `TENANT`, `REGION`, or `BRANCH` |
| `target_region_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Target region when audience type is `REGION` or `BRANCH` |
| `target_branch_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Target branch when audience type is `BRANCH` |
| filter\_json | NVARCHAR(MAX) | — | No | No | No | No | Yes | NULL | Optional additional audience-selection criteria (supplementary, never an address). For an EXTERNAL\_EMAIL audience it must be NULL; the address is in external\_email (CK\_notification\_audiences\_external\_email\_target) |
| `external_email` | `NVARCHAR` | 320 | No | No | No | No | Yes | `NULL` | The normalised (trimmed, lower-cased) recipient address of an EXTERNAL\_EMAIL audience: set exactly for that audience type, which also has every target\_\*\_id and filter\_json NULL (CK\_notification\_audiences\_external\_email\_target). Personal data: never logged or audited. Same type as notification\_recipients.external\_email. |
| `status` | `NVARCHAR` | 20 | No | No | No | No | No | `ACTIVE` | Audience lifecycle status |
| `created_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC creation timestamp |
| `created_by` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Actor responsible for creating the audience definition |
| `updated_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC timestamp of latest modification |
| `updated_by` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Actor responsible for latest modification |
| `row_version` | `ROWVERSION` | — | No | No | No | No | No | Auto | Optimistic concurrency token |

`*` These references cross module boundaries logically:

```
target_user_id
    → Identity.users

target_role_id
    → Authorization.roles

target_tenant_id
target_region_id
target_branch_id
    → Tenant Management
```

Notifications must not own or duplicate those master entities.

* * *

# 4\. Example Records

| Notification | Audience Type | User | Role | Tenant | Region | Branch | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `LOGIN_OTP` | `USER` | `U100` | — | — | — | — | `ACTIVE` |
| `USER_WELCOME` | `USER` | `U200` | — | — | — | — | `ACTIVE` |
| `APPROVAL_REQUESTED` | `MULTIPLE_USERS` | — | — | — | — | — | `ACTIVE` |
| `SYSTEM_MAINTENANCE` | `ALL_USERS` | — | — | — | — | — | `ACTIVE` |
| `REPORT_READY` | `TENANT` | — | — | `BANK_A` | — | — | `ACTIVE` |
| `REGIONAL_ANNOUNCEMENT` | `REGION` | — | — | `BANK_A` | `WEST` | — | `ACTIVE` |
| `BRANCH_ANNOUNCEMENT` | `BRANCH` | — | — | `BANK_A` | `WEST` | `MUMBAI` | `ACTIVE` |
| `HR_POLICY_UPDATE` | `ROLE` | — | `BANK_HR_HEAD` | `BANK_A` | — | — | `ACTIVE` |

For `MULTIPLE_USERS`, individual users should be represented through multiple audience rows using:

```
audience_type = USER
```

or through an explicit user-list contract that creates multiple audience entries.

The database should not store a comma-separated user list.

* * *

# 5\. Allowed Audience Type Values

Initial values:

```
USER

ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

`MULTIPLE_USERS` is primarily an API/request concept.

At persistence level, multiple explicit users should preferably become multiple:

```
USER
```

audience rows.

This keeps the data model normalized.

* * *

# 6\. `USER` Audience

`USER` targets one specific platform user.

Required:

```
target_user_id
```

Example:

```
audience_type = USER

target_user_id = U100
```

Conceptually:

```
Notification
    ↓
USER U100
    ↓
Recipient Resolution
    ↓
U100
```

Typical use cases:

```
LOGIN_OTP

PASSWORD_RESET

USER_INVITATION

USER_WELCOME

REPORT_READY
```

* * *

# 7\. Multiple Explicit Users

If a notification targets:

```
U100
U200
U300
```

the persistence model should use:

```
Audience Row 1
    USER → U100

Audience Row 2
    USER → U200

Audience Row 3
    USER → U300
```

rather than:

```
target_users_json = [...]
```

This provides:

```
Normalized relational data

Individual traceability

Simpler recipient resolution

Simpler duplicate detection
```

* * *

# 8\. `ROLE` Audience

`ROLE` targets users who currently hold a specific Authorization role at send time.

Required:

```
target_role_id
```

Example:

```
audience_type = ROLE

target_role_id = BANK_HR_HEAD
```

Optional scope context may also apply:

```
target_tenant_id = BANK_A
```

Conceptually:

```
BANK_HR_HEAD
+
BANK_A
        ↓
Authorization
        ↓
Resolve current matching users
        ↓
notification_recipients
```

Notifications must not query Authorization tables directly.

Recipient resolution must use the approved Authorization application contract.

* * *

# 9\. Role Audience Scope

A role audience may require scope context.

Example:

```
ROLE:
BANK_BRANCH_MANAGER

TENANT:
BANK_A

REGION:
WEST
```

This means:

```
Current BANK_BRANCH_MANAGER users
within BANK_A / WEST
```

The exact interpretation should be delegated to Authorization / Tenant Management contracts rather than reproduced inside Notifications.

* * *

# 10\. `TENANT` Audience

`TENANT` targets users belonging to a tenant according to the approved user/tenant relationship model.

Required:

```
target_tenant_id
```

Example:

```
audience_type = TENANT

target_tenant_id = BANK_A
```

Conceptually:

```
BANK_A
    ↓
Resolve current eligible users
    ↓
notification_recipients
```

Typical use cases:

```
Tenant maintenance

Bank-wide announcement

Tenant-specific operational notice

Marketing communication
```

* * *

# 11\. `REGION` Audience

`REGION` targets users belonging to a specific region.

Required:

```
target_tenant_id

target_region_id
```

Example:

```
TENANT = BANK_A

REGION = WEST
```

Conceptually:

```
BANK_A / WEST
        ↓
Tenant/User resolution
        ↓
Current matching users
```

* * *

# 12\. `BRANCH` Audience

`BRANCH` targets users associated with a specific branch.

Required:

```
target_tenant_id

target_region_id

target_branch_id
```

Example:

```
BANK_A
    ↓
WEST
    ↓
MUMBAI
```

The hierarchy must be validated against authoritative Tenant Management data.

Notifications must not maintain its own tenant/region/branch hierarchy.

* * *

# 13\. `ALL_USERS` Audience

`ALL_USERS` targets all currently eligible users in the platform.

Example:

```
SYSTEM_MAINTENANCE
        ↓
ALL_USERS
```

No target IDs are required.

Recipient resolution occurs asynchronously at send time.

Because the platform may contain approximately:

```
45,000 users
```

ALL\_USERS processing must be batched.

* * *

# 14\. Audience Resolution Timing

Audience membership is resolved at:

```
Send Time
```

rather than notification creation time.

This applies particularly to:

```
ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

Example:

```
Monday:
Notification scheduled for Friday

Audience:
ROLE = BANK_HR_HEAD
TENANT = BANK_A
```

On Thursday:

```
U100 loses BANK_HR_HEAD

U200 becomes BANK_HR_HEAD
```

On Friday:

```
Resolve current audience

U100
    → excluded

U200
    → included
```

This ensures scheduled notifications use current business state.

* * *

# 15\. Audience Intent Preservation

Even though recipient resolution happens at send time, the original audience selector must remain preserved.

Example:

```
Notification N100

Audience:
ROLE = BANK_HR_HEAD
TENANT = BANK_A
```

Resolved recipients:

```
U100
U200
U300
```

The system retains both:

```
Original Audience:
BANK_HR_HEAD / BANK_A

Actual Recipients:
U100
U200
U300
```

This supports:

```
Traceability

Troubleshooting

Audit context

Operational reporting
```

* * *

# 16\. Audience vs Recipient

These concepts must remain separate.

```
notification_audiences
        ↓
WHO SHOULD RECEIVE IT?
```

versus:

```
notification_recipients
        ↓
WHO ACTUALLY RESOLVED?
```

Example:

```
Audience:
BANK_HR_HEAD / BANK_A

        ↓

At send time:

U100
U200
U300

        ↓

notification_recipients
```

This distinction is fundamental to the Notifications design.

* * *

# 17\. Audience Resolution Ownership

Notifications coordinates audience resolution but does not own master membership data.

Conceptually:

```
Notifications
        ↓
Audience Type
        ↓

USER
    → Identity/User Management

ROLE
    → Authorization

TENANT
REGION
BRANCH
    → Tenant/User Management

ALL_USERS
    → User Management / appropriate user directory contract
```

Notifications receives the resolved user IDs and materializes them into:

```
notification_recipients
```

* * *

# 18\. Authorization Boundary

For:

```
audience_type = ROLE
```

Authorization remains authoritative for:

```
Role existence

Role status

Current user-role assignments

Assignment validity

Assignment scope
```

Notifications must not directly query:

```
roles

user_role_assignments

user_role_assignment_scopes
```

Instead:

```
Notifications
        ↓
Authorization Port / Contract
        ↓
Resolve eligible users
```

* * *

# 19\. Tenant Management Boundary

Tenant Management remains authoritative for:

```
Tenant

Region

Branch

Hierarchy relationships
```

Notifications may preserve selector references such as:

```
target_tenant_id

target_region_id

target_branch_id
```

but does not own their lifecycle.

* * *

# 20\. Identity / User Boundary

Identity/User Management remains authoritative for:

```
User existence

User lifecycle

User eligibility
```

A `USER` audience may reference a user that later becomes:

```
DEACTIVATED

SUSPENDED
```

before a scheduled notification is sent.

Recipient resolution at send time should apply the agreed eligibility rules.

* * *

# 21\. Filter JSON

`filter_json` is an optional extensibility mechanism for additional audience-selection criteria that do not justify immediate schema changes.

Example:

```json
{
  "includeActiveUsersOnly": true
}
```

Future examples may include:

```json
{
  "userType": "EXTERNAL"
}
```

or:

```json
{
  "businessSegment": "RETAIL"
}
```

This field must not become an uncontrolled replacement for properly modeled audience fields.

Use explicit columns for stable first-class concepts.

* * *

# 22\. Avoid Overloading `filter_json`

Do not store core selectors such as:

```
tenantId

regionId

branchId

roleId
```

only inside JSON.

They already have stable business meaning and should use explicit columns.

`filter_json` should only support supplementary criteria.

* * *

# 23\. Audience Deduplication

A user may match multiple audience selectors.

Example:

```
Audience 1:
ROLE = BANK_HR_HEAD

Audience 2:
TENANT = BANK_A
```

User U100 may satisfy both.

Recipient resolution must produce:

```
One notification_recipient row for U100
```

not:

```
Two duplicate recipient rows
```

Conceptually:

```
Audience Results
    ↓
Union
    ↓
Deduplicate by user_id
    ↓
notification_recipients
```

* * *

# 24\. Audience Combination Semantics

Multiple audience rows should initially use:

```
OR
```

semantics.

Example:

```
Audience:
ROLE = BANK_HR_HEAD

Audience:
ROLE = BANK_BOARD_DIRECTOR
```

means:

```
BANK_HR_HEAD
OR
BANK_BOARD_DIRECTOR
```

The resolved recipient set is the union of both audiences.

Where combined constraints are required, such as:

```
BANK_HR_HEAD
within
BANK_A
```

they should be represented in the same audience row:

```
audience_type = ROLE

target_role_id = BANK_HR_HEAD

target_tenant_id = BANK_A
```

rather than relying on cross-row AND behavior.

* * *

# 25\. Broadcast Validation

If the associated:

```
notification_types.allow_broadcast = false
```

the system should reject broad audience types such as:

```
ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

where the requested audience semantics constitute a broadcast.

Example:

```
LOGIN_OTP
allow_broadcast = false

Audience:
ALL_USERS
```

Result:

```
Reject notification request
```

* * *

# 26\. Marketing Audience Behavior

Marketing notifications may target:

```
USER

ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

where permitted.

However, audience inclusion does not guarantee delivery.

After recipients are resolved:

```
User Preferences

Consent

Channel Policy
```

must still be evaluated individually.

Conceptually:

```
Audience includes U100
        ↓
Recipient U100 created
        ↓
Marketing preference checked
        ↓
Opted out?
    ├── Yes → suppress optional delivery
    └── No  → continue
```

* * *

# 27\. System / Mandatory Audience Behavior

For mandatory notifications:

```
Audience Resolution
        ↓
Recipient Resolution
        ↓
Mandatory policy
        ↓
Applicable mandatory channels delivered
```

User preference must not suppress channel delivery where:

```
notification_type_channels.is_mandatory = true
```

Audience selection and mandatory-channel policy remain separate concerns.

* * *

# 28\. Large Audience Processing

Audience resolution must support the expected platform scale of approximately:

```
45,000 users
```

Broad audience resolution should therefore be:

```
Asynchronous

Batched

Memory-safe

Retryable
```

Avoid:

```
Resolve 45,000 users
        ↓
Load all objects in memory
        ↓
Create all records in one giant transaction
```

Prefer:

```
Resolve Batch 1
    ↓
Create recipients

Resolve Batch 2
    ↓
Create recipients

...

Until complete
```

* * *

# 29\. Audience Resolution Failure

If audience resolution fails due to a temporary dependency failure:

```
Authorization unavailable

Tenant Management unavailable

User directory unavailable
```

the system should not automatically treat the audience as empty.

Instead:

```
Resolution failure
        ↓
Retry according to processing policy
```

Only a successful resolution returning zero users should be interpreted as:

```
No recipients found
```

* * *

# 30\. Zero Recipient Behavior

A valid audience may resolve to zero users.

Example:

```
ROLE = BANK_AUDITOR
TENANT = BANK_A
```

but no current user has that role.

This should be treated separately from technical failure.

Conceptually:

```
Audience resolved successfully

Recipient count = 0
```

The notification lifecycle should then follow an explicit no-recipient policy.

It should not create fake delivery records.

* * *

# 31\. Allowed Status Values

Initial values:

```
ACTIVE

INACTIVE
```

## `ACTIVE`

The audience selector participates in recipient resolution.

## `INACTIVE`

The audience definition is retained for historical/configuration reasons but should not participate in future resolution.

For most concrete notifications, audience rows will normally remain ACTIVE throughout processing rather than being administratively reused.

* * *

# 32\. Constraints

## Parent Notification Required

Every audience row must reference:

```
notifications.notification_id
```

* * *

## Controlled Audience Type

`audience_type` must contain a supported:

```
NOTIFICATION_AUDIENCE_TYPE
```

value.

* * *

## USER Validation

When:

```
audience_type = USER
```

require:

```
target_user_id IS NOT NULL
```

and normally require:

```
target_role_id IS NULL

target_region_id IS NULL

target_branch_id IS NULL
```

unless future policy explicitly supports additional narrowing.

* * *

## ROLE Validation

When:

```
audience_type = ROLE
```

require:

```
target_role_id IS NOT NULL
```

Optional:

```
target_tenant_id

target_region_id

target_branch_id
```

may narrow the role audience.

* * *

## TENANT Validation

When:

```
audience_type = TENANT
```

require:

```
target_tenant_id IS NOT NULL
```

* * *

## REGION Validation

When:

```
audience_type = REGION
```

require:

```
target_tenant_id IS NOT NULL

target_region_id IS NOT NULL
```

* * *

## BRANCH Validation

When:

```
audience_type = BRANCH
```

require:

```
target_tenant_id IS NOT NULL

target_region_id IS NOT NULL

target_branch_id IS NOT NULL
```

* * *

## ALL\_USERS Validation

When:

```
audience_type = ALL_USERS
```

all specific target ID columns should normally be:

```
NULL
```

* * *

# 33\. Recommended Indexes

## Notification Audience Lookup

```
CREATE INDEX IX_notification_audiences_notification_status
ON notification_audiences(
    notification_id,
    status
);
```

Purpose:

```
Resolve active audience definitions for a notification
```

* * *

## User Audience Lookup

```
CREATE INDEX IX_notification_audiences_user
ON notification_audiences(
    target_user_id
)
WHERE target_user_id IS NOT NULL;
```

Useful for:

```
Operational queries

Notification correlation by targeted user
```

* * *

## Role Audience Lookup

```
CREATE INDEX IX_notification_audiences_role
ON notification_audiences(
    target_role_id
)
WHERE target_role_id IS NOT NULL;
```

* * *

## Tenant Audience Lookup

```
CREATE INDEX IX_notification_audiences_tenant
ON notification_audiences(
    target_tenant_id
)
WHERE target_tenant_id IS NOT NULL;
```

* * *

## Region / Branch Lookup

Where operational use justifies it:

```
CREATE INDEX IX_notification_audiences_region
ON notification_audiences(
    target_region_id
)
WHERE target_region_id IS NOT NULL;
```

```
CREATE INDEX IX_notification_audiences_branch
ON notification_audiences(
    target_branch_id
)
WHERE target_branch_id IS NOT NULL;
```

* * *

# 34\. Relationships

Parent relationship:

```
notifications
        │
        │ 1:N
        ▼
notification_audiences
```

Resolution relationship:

```
notification_audiences
        ↓
Audience Resolver
        ↓
notification_recipients
```

Overall:

```
notifications
        │
        ├── notification_audiences
        │        ↓
        │   Recipient Resolution
        │        ↓
        └── notification_recipients
```

The audience and recipient tables do not require a direct one-to-one relationship because one recipient may result from multiple audience selectors.

* * *

# 35\. Recipient Resolution Example

Notification:

```
SYSTEM_MAINTENANCE
```

Audience definitions:

```
Audience 1:
ROLE = BANK_HR_HEAD

Audience 2:
ROLE = BANK_TECH_ADMIN
```

Resolution:

```
BANK_HR_HEAD
    → U100
    → U200

BANK_TECH_ADMIN
    → U200
    → U300
```

Deduplicated recipients:

```
U100

U200

U300
```

Result:

```
3 notification_recipients
```

not:

```
4
```

* * *

# 36\. Scheduled Notification Example

On Monday:

```
Notification:
SYSTEM_MAINTENANCE

scheduled_at:
Friday 18:00 UTC

Audience:
ALL_USERS
```

No recipient rows need to be permanently frozen on Monday.

On Friday:

```
Resolve current eligible users
        ↓
Create notification_recipients
        ↓
Continue delivery processing
```

This follows the agreed send-time resolution model.

* * *

# 37\. Identity Boundary

Notifications may reference:

```
target_user_id
```

but Identity/User Management remains authoritative for:

```
User existence

User lifecycle

Current profile

Current email
```

Notifications should not duplicate the user entity.

* * *

# 38\. Authorization Boundary

Notifications may reference:

```
target_role_id
```

but Authorization remains authoritative for:

```
Role definition

Role status

User-role assignment

Assignment validity

Scope
```

Notifications must use an approved application-level contract to resolve role audiences.

* * *

# 39\. Tenant Management Boundary

Notifications may reference:

```
target_tenant_id

target_region_id

target_branch_id
```

but Tenant Management remains authoritative for:

```
Tenant lifecycle

Region lifecycle

Branch lifecycle

Hierarchy relationships
```

Notifications must not maintain duplicate hierarchy tables.

* * *

# 40\. Audit Requirements

Audience creation and modification should be auditable where relevant.

Examples:

```
Audience added

Audience removed/inactivated

Target role changed

Target tenant changed

Target region changed

Target branch changed

Audience filter changed
```

Audit context may include:

```
notification_id

notification_audience_id

audience_type

target references

actor

timestamp
```

Operational audience rows remain owned by Notifications.

Immutable audit history remains owned by the Audit capability.

* * *

# 41\. Security / Data Classification

`notification_audiences` may contain:

```
User identifiers

Role identifiers

Tenant identifiers

Region identifiers

Branch identifiers
```

It does not contain:

```
Email addresses

Phone numbers

FCM tokens

OTP values

Rendered notification content

Provider credentials
```

Audience filters must not contain secrets or unnecessarily duplicated sensitive user data.

* * *

# 42\. Developer Guidelines

## 42.1 Preserve Audience Intent

Do not discard the original audience selector after recipient resolution.

The original selector is important for traceability.

* * *

## 42.2 Resolve Dynamic Audiences at Send Time

For:

```
ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

resolve current membership at dispatch time.

* * *

## 42.3 Normalize Multiple Explicit Users

Do not store user IDs as:

```
CSV

JSON array

Comma-separated string
```

when normalized USER audience rows can represent them.

* * *

## 42.4 Deduplicate Resolved Users

One user should become one:

```
notification_recipient
```

per notification even if they match multiple audience selectors.

* * *

## 42.5 Do Not Query Other Module Tables Directly

Use module contracts for:

```
Role resolution

Tenant hierarchy

User resolution
```

* * *

## 42.6 Do Not Treat Dependency Failure as Empty Audience

Differentiate:

```
Successful resolution with zero results
```

from:

```
Audience resolution failure
```

* * *

## 42.7 Do Not Put Delivery Channels Here

Audience answers:

```
WHO?
```

Channel configuration answers:

```
HOW?
```

Keep them separate.

* * *

## 42.8 Do Not Put User Preferences Here

Preferences are evaluated after users have been resolved.

They belong to:

```
user_notification_preferences
```

* * *

## 42.9 Do Not Put Delivery Status Here

Delivery status belongs to:

```
notification_deliveries

notification_delivery_attempts
```

* * *

## 42.10 Avoid Uncontrolled JSON Filtering

Use:

```
filter_json
```

only for genuine supplementary/extensible criteria.

Stable first-class selectors belong in explicit columns.

* * *

# 43\. Entity Summary

```
Entity:
notification_audiences

Purpose:
Defines the intended audience selector for a concrete notification

Store:
SQL

Ownership:
Notifications Module

Parent:
notifications

Supports Single User:
Yes

Supports Multiple Explicit Users:
Yes, through multiple USER audience rows

Supports Role Audience:
Yes

Supports Tenant Audience:
Yes

Supports Region Audience:
Yes

Supports Branch Audience:
Yes

Supports All Users:
Yes

Audience Resolution:
At send time

Recipient Deduplication:
Required

Supports Large Audiences:
Yes

Stores Actual Recipients:
No

Stores Delivery Channel:
No

Stores User Preferences:
No

Stores Provider Data:
No
```

The key separation is:

```
Notification
        ↓
WHAT concrete notification occurred

Audience
        ↓
WHO is intended conceptually

Recipient
        ↓
WHO actually matched at send time

Delivery
        ↓
WHICH channel was attempted

Delivery Attempt
        ↓
WHAT happened with provider/device execution
```

## Change note (2026-11-01, My Page)

Added the EXTERNAL\_EMAIL audience type (migration 20261031100000\_notifications\_external\_recipients; docs/decisions/2026-10-31-my-page.md M14 and C8; ADR-0064). It names an email address rather than a user, so it has no target id: the normalised address is kept in filter\_json, enforced by a check constraint. It is accepted only for notification types flagged allows\_external\_recipients and only on the EMAIL channel (3.5.9.9, 3.6.9.1). Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified.

## Change note (2026-11-01, My Page C26)

Amends the 2026-11-01 note above. The EXTERNAL\_EMAIL address now has its own column, notification\_audiences.external\_email (NVARCHAR(320), the type and collation of notification\_recipients.external\_email), instead of filter\_json (PO decision 2026-11-01; migration 20261101100000\_notification\_audience\_external\_email; ADR-0064 addendum). CK\_notification\_audiences\_external\_email\_target now requires external\_email to be NOT NULL exactly when audience\_type = EXTERNAL\_EMAIL, and for that type every target\_\*\_id and filter\_json to be NULL; every other type must leave external\_email NULL. The migration moves any existing address out of filter\_json. The NotificationClient contract (audienceType plus audienceValue), the 6010 rule and the 6004 address check are unchanged. The address is personal data and appears in no log line, audit payload or error message. Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified.
