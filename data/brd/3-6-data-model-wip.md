---
pageId: "4816905"
title: "3.6. Data Model [WIP]"
spaceKey: "MIDAS"
version: 21
lastModified: "2026-10-26T03:57:43.969Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/4816905/3.6.+Data+Model+WIP"
parentId: "5079051"
rootPageId: "5079051"
depth: 1
ancestors: ["3. Backend Platform"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6. Data Model [WIP]

|  |
| --- |

## User Management model extension

Two User Management SQL entities are now defined. Existing baseline counts require reconciliation with all in-flight additions; documented counts never imply implementation.

3.6.3 User Management [[3.6.3. User Management]]

# 1\. Purpose

This page is the **master index for all database entities across the entire platform**.

It provides a single place to:

- Discover all platform entities

- Identify which module owns each entity

- Identify the underlying data store

- Track entity-documentation status

- Navigate to module-level entity indexes

- Navigate to individual entity documentation pages

- Understand high-level data ownership across modules

This page should remain a lightweight platform-wide catalogue.

Detailed schema design belongs on:

```text
Module Entity Index
        ↓
Individual Entity Page
```

The hierarchy is:

```text
Platform Data Model - Master Entity Index
│
├── Identity Data Model - Entity Index
│     └── Individual Identity Entities
│
├── Authorization Data Model - Entity Index
│     └── Individual Authorization Entities
│
├── User Management Data Model - Entity Index
│     └── Individual User Management Entities
│
├── Tenant Management Data Model - Entity Index
│     └── Individual Tenant Management Entities
│
├── Data Ingestion Data Model - Entity Index
│     └── Individual Data Ingestion Entities
│
├── Data Aggregation Data Model - Entity Index
│     └── Individual Data Aggregation Entities
│
├── Data Visualization Data Model - Entity Index
│     └── Individual Data Visualization Entities
│
├── Data Export Data Model - Entity Index
│     └── Individual Data Export Entities
│
├── Notification Data Model - Entity Index
│     └── Individual Notification Entities
│
├── Audit Data Model - Entity Index
│     └── Individual Audit Entities
│
├── Sales / CRM Data Model - Entity Index
│     └── Individual Sales / CRM Entities
│
└── System Health Data Model - Entity Index
      └── Individual System Health Entities
```

This master index must be updated whenever an entity is:

```text
Introduced
Renamed
Moved between modules
Deprecated
Replaced
Removed
```

* * *

# 2\. Module Entity Indexes

| # | Module / Area | Module Entity Index | Status |
| --- | --- | --- | --- |
| 1 | Identity | Identity Data Model - Entity Index | ✅ Defined |
| 2 | Authorization | Authorization Data Model - Entity Index | ✅ Defined |
| 3 | User Management | User Management Data Model - Entity Index | ⬜ Pending |
| 4 | Tenant Management | 3.6.4 Tenant Management [[3.6.4. Tenant Management Data Model]] | Approved prospect-slice design; implementation pending |
| 5 | Data Ingestion Service | Data Ingestion Data Model - Entity Index | ⬜ Pending |
| 6 | Data Aggregation Service | Data Aggregation Data Model - Entity Index | ⬜ Pending |
| 7 | Data Visualization Service | Data Visualization Data Model - Entity Index | ⬜ Pending |
| 8 | Data Export Service | Data Export Data Model - Entity Index | ⬜ Pending |
| 9 | Notification | Notification Data Model - Entity Index | ✅ Defined |
| 10 | Audit | Audit Data Model - Entity Index | 🟡 In Progress |
| 11 | Sales / CRM | 3.6.11 Sales CRM [[3.6.11. Sales CRM Data Model]] | Approved prospect-slice design; implementation pending |
| 12 | Approvals | 3.6.12 Approvals [[3.6.12. Approvals Data Model]] | Approved prospect-review design; implementation pending |
| 13 | System Health | System Health Data Model - Entity Index | ⬜ Pending |

Additional module indexes should be added as the platform architecture evolves.

* * *

# 3\. Master Entity Index

## 3.1 Identity

| # | Entity Name | Data Store | Purpose | Status | Documentation |
| --- | --- | --- | --- | --- | --- |
| 1 | `users` | SQL | Stores core user identity and account lifecycle information | ✅ Documented | Users [[3.6.1.1. Users]] |
| 2 | `user_invitations` | SQL | Stores secure invite-only onboarding invitation lifecycle | ✅ Documented | User Invitations [[3.6.1.2. User Invitations]] |
| 3 | `user_credentials` | SQL | Stores current password credential and credential-security state | ✅ Documented | User Credentials [[3.6.1.3. User Credentials]] |
| 4 | `user_password_history` | SQL | Stores historical password hashes for password-reuse validation | ✅ Documented | User Password History [[3.6.1.4. User Password History]] |
| 5 | `mfa_challenges` | SQL | Stores MFA / OTP challenges for activation, login, reset and sensitive operations | ✅ Documented | MFA Challenges [[3.6.1.5. MFA Challenges]] |
| 6 | `user_devices` | SQL | Stores recognized browser/application installations associated with users | ✅ Documented | User Devices [[3.6.1.6. User Devices]] |
| 7 | `device_push_tokens` | SQL | Stores push-notification registrations associated with user devices | ✅ Documented | Device Push Tokens [[3.6.1.7. Device Push Tokens]] |
| 8 | `user_sessions` | SQL | Stores authenticated user sessions across devices | ✅ Documented | User Sessions [[3.6.1.8. User Sessions]] |
| 9 | `refresh_tokens` | SQL | Stores refresh-token verifiers, rotation and reuse lifecycle | ✅ Documented | Refresh Tokens [[3.6.1.9. Refresh Tokens]] |
| 10 | `login_attempts` | SQL | Stores authentication attempts for security, lockout and operational analysis | ✅ Documented | Login Attempts [[3.6.1.10. Login Attempts]] |
| 11 | `password_reset_requests` | SQL | Stores forgot-password/password-reset requests and token lifecycle | ✅ Documented | Password Reset Requests [[3.6.1.11. Password Reset Requests]] |

Total Identity SQL Entities:

```text
11
```

* * *

## 3.2 Authorization

| # | Entity Name | Data Store | Purpose | Status | Documentation |
| --- | --- | --- | --- | --- | --- |
| 12 | `roles` | SQL | Defines system and future custom Authorization roles | ✅ Documented | Roles [[3.6.2.1. Roles]] |
| 13 | `permissions` | SQL | Defines system-controlled business capabilities used for access control | ✅ Documented | Permissions [[3.6.2.2. Permissions]] |
| 14 | `role_permissions` | SQL | Maps permissions to roles | ✅ Documented | Role Permissions [[3.6.2.3. Role Permissions]] |
| 15 | `user_role_assignments` | SQL | Assigns one or more roles to a user and maintains assignment lifecycle | ✅ Documented | User Role Assignments [[3.6.2.4. User Role Assignments]] |
| 16 | `user_role_assignment_scopes` | SQL | Defines platform, tenant, region or branch scopes for role assignments | ✅ Documented | User Role Assignment Scopes [[3.6.2.5. User Role Assignment Scopes]] |
| 17 | `role_assignment_rules` | SQL | Defines which roles may assign which target roles and under which scope rules | ✅ Documented | Role Assignment Rules [[3.6.2.6. Role Assignment Rules]] |

Total Authorization SQL Entities:

```text
6
```

No separate entity is currently required for:

```text
authorization_versions
```

Authorization versioning is handled through fields on existing entities plus cache invalidation.

* * *

## 3.3 User Management

Two SQL entities extend global Identity users with business context; implementation remains pending.

| Entity | Store | Purpose | Status |
| --- | --- | --- | --- |
| user\_business\_profiles | SQL | Primary position and optional employee fields | Design documented |
| user\_reporting\_lines | SQL | Pending/effective reporting history | Design documented |

User Management model [[3.6.3. User Management]]

Business Profiles [[3.6.3.1. User Business Profiles]]

Reporting Lines [[3.6.3.2. User Reporting Lines]]

## 3.4 Tenant Management

| # | Entity Name | Module | Data Store | Purpose | Status | Documentation |
| --- | --- | --- | --- | --- | --- | --- |
| 18 | `tenants` | Tenant Management | SQL | Stores tenant / bank master information | ⬜ Pending | Tenants |

Additional Tenant Management entities will be added after detailed module design.

Potential future areas may include:

```text
Tenant profile

Tenant settings

Tenant lifecycle

Tenant organizational structure

Regions

Branches

Tenant configuration
```

These are placeholders for future modelling and are not yet finalized entities.

* * *

## 3.5 Data Ingestion Service

No Data Ingestion entities have been finalized yet.

Future entities will be added here after Data Ingestion Service design is completed.

```text
TBD
```

* * *

## 3.6 Data Aggregation Service

No Data Aggregation entities have been finalized yet.

Future entities will be added here after Data Aggregation Service design is completed.

```text
TBD
```

* * *

## 3.7 Data Visualization Service

No Data Visualization entities have been finalized yet.

Future entities will be added here after Data Visualization Service design is completed.

```text
TBD
```

* * *

## 3.8 Data Export Service

No Data Export entities have been finalized yet.

Future entities will be added here after Data Export Service design is completed.

```text
TBD
```

* * *

## 3.9 Notification

| # | Entity Name | Data Store | Purpose | Status | Documentation |
| --- | --- | --- | --- | --- | --- |
| 19 | `notification_types` | SQL | Defines logical notification types understood by the platform | ✅ Documented | [Notification Types](CONFLUENCE_PAGE_LINK) |
| 20 | `notification_type_channels` | SQL | Defines which channels each notification type supports and the applicable channel policy | ✅ Documented | [Notification Type Channels](CONFLUENCE_PAGE_LINK) |
| 21 | `notification_templates` | SQL | Stores channel-specific and locale-specific reusable notification templates | ✅ Documented | [Notification Templates](CONFLUENCE_PAGE_LINK) |
| 22 | `notifications` | SQL | Stores each concrete logical notification occurrence and orchestration lifecycle | ✅ Documented | [Notifications](CONFLUENCE_PAGE_LINK) |
| 23 | `notification_audiences` | SQL | Stores the intended audience selectors for a notification | ✅ Documented | [Notification Audiences](CONFLUENCE_PAGE_LINK) |
| 24 | `notification_recipients` | SQL | Stores actual deduplicated users resolved from notification audiences at send time | ✅ Documented | [Notification Recipients](CONFLUENCE_PAGE_LINK) |
| 25 | `notification_deliveries` | SQL | Stores one recipient/channel delivery and its summarized delivery lifecycle | ✅ Documented | [Notification Deliveries](CONFLUENCE_PAGE_LINK) |
| 26 | `notification_delivery_attempts` | SQL | Stores individual provider/device delivery attempts and retries | ✅ Documented | [Notification Delivery Attempts](CONFLUENCE_PAGE_LINK) |
| 27 | `user_notification_preferences` | SQL | Stores user notification preferences by notification type/category and channel | ✅ Documented | [User Notification Preferences](CONFLUENCE_PAGE_LINK) |
| 28 | `notification_attachments` | SQL | Stores attachment metadata and secure external-storage references associated with notifications | ✅ Documented | [Notification Attachments](CONFLUENCE_PAGE_LINK) |

Total Notification SQL Entities:

```text
10
```

Notification attachment binary content is stored separately in:

```text
Azure Blob Storage
```

and is not counted as a separate database entity.

Notification operational history remains separate from immutable Audit history.

* * *

## 3.10 Audit

| # | Entity Name | Data Store | Purpose | Status | Documentation |
| --- | --- | --- | --- | --- | --- |
| 29 | `audit_events` | Cosmos DB / NoSQL | Stores immutable platform security, business and compliance audit events | 🟡 In Progress | Audit Events |

Additional Audit entities may be introduced when the module is designed in detail.

* * *

## 3.11 Sales / CRM

No Sales / CRM entities have been finalized yet.

Future entities will be added here after Sales / CRM module design is completed.

```text
TBD
```

* * *

## 3.13 System Health

No System Health entities have been finalized yet.

Future entities will be added here after System Health module design is completed.

```text
TBD
```

* * *

# 4\. Current Platform Entity Count

Based on entities currently identified:

| Module | Entity Count |
| --- | --- |
| Identity | 11 |
| Authorization | 6 |
| User Management | 0 |
| Tenant Management | 1 |
| Data Ingestion Service | 0 |
| Data Aggregation Service | 0 |
| Data Visualization Service | 0 |
| Data Export Service | 0 |
| Notification | 10 |
| Audit | 1 |
| Sales / CRM | 0 |
| System Health | 0 |
| **Total Currently Identified** | **29** |

This count should increase as additional modules are designed.

Entities marked as placeholders should not be included in the count until their data model is formally approved.

* * *

# 5\. High-Level Entity Grouping

```text
Platform
│
├── Identity
│   ├── users
│   ├── user_invitations
│   ├── user_credentials
│   ├── user_password_history
│   ├── mfa_challenges
│   ├── user_devices
│   ├── device_push_tokens
│   ├── user_sessions
│   ├── refresh_tokens
│   ├── login_attempts
│   └── password_reset_requests
│
├── Authorization
│   ├── roles
│   ├── permissions
│   ├── role_permissions
│   ├── user_role_assignments
│   ├── user_role_assignment_scopes
│   └── role_assignment_rules
│
├── User Management
│   └── TBD
│
├── Tenant Management
│   └── tenants
│
├── Data Ingestion Service
│   └── TBD
│
├── Data Aggregation Service
│   └── TBD
│
├── Data Visualization Service
│   └── TBD
│
├── Data Export Service
│   └── TBD
│
├── Notification
│   ├── notification_types
│   ├── notification_type_channels
│   ├── notification_templates
│   ├── notifications
│   ├── notification_audiences
│   ├── notification_recipients
│   ├── notification_deliveries
│   ├── notification_delivery_attempts
│   ├── user_notification_preferences
│   └── notification_attachments
│
├── Audit
│   └── audit_events
│
├── Sales / CRM
│   └── TBD
│
└── System Health
    └── TBD
```

* * *

# 6\. Cross-Module Ownership Principles

Each entity must have one clear owning module.

Other modules may reference an entity where required, but ownership remains with the module responsible for that data lifecycle.

For example:

```text
Identity.users
        ↓
referenced by
Authorization.user_role_assignments
```

but:

```text
Identity owns users

Authorization owns user_role_assignments
```

Likewise:

```text
Tenant Management.tenants
        ↓
referenced by
Authorization.user_role_assignment_scopes
```

but tenant lifecycle remains owned by Tenant Management.

Notifications also follows the same principle.

For example:

```text
Identity.users
        ↓
referenced by
Notifications.notification_recipients
```

but:

```text
Identity owns user lifecycle

Notifications owns notification-recipient lifecycle
```

Likewise:

```text
Identity.device_push_tokens
        ↓
consumed by
Notifications PUSH delivery
```

but:

```text
Identity owns push-token lifecycle

Notifications owns notification delivery and delivery-attempt lifecycle
```

Cross-module foreign keys, logical references and service contracts should therefore be introduced deliberately and documented explicitly.

* * *

# 7\. Identity vs Authorization Boundary

Identity owns:

```text
Who is the user?

Can the user authenticate?

Is the session valid?
```

Authorization owns:

```text
Which roles does the user have?

Which permissions do those roles grant?

Where do those permissions apply?

May the user perform this operation?
```

Conceptually:

```text
Identity
    ↓
AuthenticatedPrincipal
    ↓
Authorization
    ↓
ALLOW / DENY
```

This boundary should remain reflected in entity ownership.

* * *

# 8\. Notifications Ownership Boundary

Notifications owns:

```text
Notification Types

Notification Channel Policy

Notification Templates

Notification Orchestration

Audience Definitions

Recipient Materialization

User Notification Preferences

Notification Deliveries

Delivery Attempts

In-App Notification State

Attachment Associations
```

Notifications does not own:

```text
User Identity

Current User Email

User Devices

Device Push Tokens

Roles

Role Assignments

Tenant

Region

Branch

Immutable Audit Events
```

Conceptually:

```text
Identity / Authorization / Tenant / Business Modules
                         ↓
                Notification Request
                         ↓
                   Notifications
                         ↓
        ┌────────────────┼────────────────┐
        │                │                │
        ▼                ▼                ▼
      EMAIL             PUSH            IN_APP
        │                │
        ▼                ▼
   Azure ACS            FCM
```

Notifications may consume data from other modules through explicit module contracts but should not directly mutate their repositories.

* * *

# 9\. Data Store Classification

The `Data Store` column identifies where each entity is persisted.

Current supported classifications include:

```text
SQL

Cosmos DB / NoSQL

Blob Storage

Cache

Other
```

Typical use:

```text
SQL
    → Structured operational and relational data

Cosmos DB / NoSQL
    → Audit, historical, analytical or document-oriented data

Blob Storage
    → Raw files, uploads, exports and document objects

Cache
    → Non-authoritative high-speed temporary state
```

Cache entries are normally not treated as authoritative business entities unless explicitly documented.

Notification attachments are an example where:

```text
notification_attachments
    → SQL metadata

Attachment Binary
    → Blob Storage
```

* * *

# 10\. Entity Documentation Status

| Status | Meaning |
| --- | --- |
| ✅ Documented | Detailed entity documentation is complete |
| 🟡 In Progress | Entity documentation is currently being prepared |
| ⬜ Pending | Entity has been identified but detailed documentation has not started |
| ⚠️ Review Required | Entity or documentation requires architecture review |
| 🗑 Deprecated | Entity should no longer be used |

* * *

# 11\. Standard Entity Documentation Structure

Each entity should have an individual Confluence page containing:

```text
1. Entity Name

2. Purpose

3. Table Definition

4. Example Records

5. Allowed Status / Type Values
   where applicable

6. Constraints

7. Recommended Indexes

8. Relationships

9. Audit Requirements
   where applicable

10. Security / Data Classification
    where applicable

11. Developer Guidelines

12. Entity Summary
```

For SQL entities, use:

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

For NoSQL entities, document the equivalent JSON/document structure and expected types.

Individual entity pages may contain additional sections where required for lifecycle, processing, integration or module-boundary behavior.

* * *

# 12\. Entity Naming Principles

Entity names should:

```text
Use lowercase snake_case database naming

Represent business/domain concepts clearly

Avoid implementation-specific names where possible

Remain consistent across modules
```

Examples:

```text
user_role_assignments

password_reset_requests

device_push_tokens

notification_delivery_attempts

user_notification_preferences
```

Avoid vague entity names such as:

```text
data

details

mapping

config_data

misc
```

unless the domain meaning is explicit.

* * *

# 13\. Data Modelling Principles

All entities should follow these principles where applicable:

```text
Use explicit primary keys

Define foreign keys intentionally

Define unique constraints explicitly

Define nullable fields deliberately

Persist timestamps in UTC

Document default values

Create indexes from real query patterns

Avoid unnecessary duplication

Keep module ownership explicit

Separate authentication and authorization concerns

Separate operational state from immutable audit history

Preserve historical traceability

Avoid physical deletion where compliance/history requires retention

Do not create metadata tables for stable technical constants unnecessarily

Use code constants for stable technical/domain enums where appropriate

Keep secrets outside business data tables
```

* * *

# 14\. Cross-Module Relationship Documentation

Whenever an entity references an entity owned by another module, its documentation should identify:

```text
Owning Module

Referenced Module

Referenced Entity

Foreign Key / Logical Reference

Why the dependency exists

Lifecycle implications
```

Example:

```text
Authorization.user_role_assignments.user_id
        ↓
Identity.users.user_id
```

Ownership remains:

```text
Identity
    → user lifecycle

Authorization
    → role-assignment lifecycle
```

Notifications example:

```text
Notifications.notification_recipients.user_id
        ↓
Identity.users.user_id
```

Ownership remains:

```text
Identity
    → user lifecycle

Notifications
    → notification-recipient lifecycle
```

Another example:

```text
Notifications PUSH Delivery
        ↓
Identity.device_push_tokens
```

Ownership remains:

```text
Identity
    → push-token registration lifecycle

Notifications
    → push-delivery lifecycle
```

* * *

# 15\. Change Management

When an entity changes:

```text
Database Migration
        +
Entity Documentation Update
        +
Module Entity Index Update
        +
Master Entity Index Update
        +
API / Contract Review
        +
Test Update
```

should normally happen in the same development change.

If the change affects another module, the related cross-module contract should also be reviewed.

Significant architectural changes should be captured through an ADR where appropriate.

* * *

# 16\. Adding a New Entity

Whenever a new entity is introduced:

1. Confirm the owning module.

2. Create the detailed entity page.

3. Add it to the module-specific entity index.

4. Add it to this master index.

5. Specify the data store.

6. Document its purpose.

7. Add its Confluence link.

8. Update documentation status.

9. Document cross-module relationships where applicable.

10. Review audit/security implications.

* * *

# 17\. Deprecating an Entity

Whenever an entity is deprecated:

1. Mark it as `🗑 Deprecated`.

2. Document why it was deprecated.

3. Link to its replacement where applicable.

4. Define the migration approach.

5. Update the module index.

6. Update the master platform index.

7. Do not silently remove historical documentation.

* * *

# 18\. Master Index Maintenance Rule

The module-specific entity index is the authoritative catalogue for that module.

This page is the platform-wide roll-up.

Therefore:

```text
Individual Entity
        ↓
Module Entity Index
        ↓
Platform Master Entity Index
```

All three levels should remain synchronized.

The module sequence in this master document should remain:

```text
1. Identity

2. Authorization

3. User Management

4. Tenant Management

5. Data Ingestion Service

6. Data Aggregation Service

7. Data Visualization Service

8. Data Export Service

9. Notification

10. Audit

11. Sales / CRM

12. System Health
```

When entities are added to a previously empty module, global entity numbering in the master index should be reviewed so that this document continues to follow the agreed module ordering.

* * *

# 19\. Final Principle

This page should remain:

```text
One Platform
      ↓
One Master Entity Index
      ↓
Multiple Module Entity Indexes
      ↓
All SQL / NoSQL Entities
      ↓
One Detailed Page per Entity
```

The purpose of this page is navigation, ownership visibility, documentation tracking and platform-wide data-model governance.

Detailed schema design should remain within the relevant module and individual entity documentation.

## User Management Department metadata extension — 17 October 2026

The 3.6.3 module now has four SQL entities. Existing profiles use department\_id FK; reporting history is retained. New entities: 3.6.3.3. Departments [[3.6.3.3. Departments]] and 3.6.3.4. Department Role Mappings [[3.6.3.4. Department Role Mappings]]. No new global Identity Department field or tenant-employment table is introduced. 3.5.3.0. Create User and Department Contract Decisions [[3.5.3.0. Create User and Department Contract Decisions]].

## 18 October 2026 — Tenant, Sales CRM and Approvals entity indexes

3.6.4 Tenant: five physical tables [[3.6.4. Tenant Management Data Model]] · 3.6.11 Sales CRM: five physical tables [[3.6.11. Sales CRM Data Model]] · 3.6.12 Approvals: four physical tables [[3.6.12. Approvals Data Model]]. These fourteen SQL entity designs supersede the older 'no finalized Sales entities' and pending-Tenant placeholders for this slice. Existing tenants identity is extended/preserved, not duplicated into a second bank master. Total platform physical-table counts elsewhere on this WIP page are historical and are not reconciled against the repository by this documentation publication.

Approvals is module12; Sales CRM is11. Historical System Health module numbering in this WIP inventory is not an approval design and does not create a numbering collision in new model page titles. Do not renumber published service/config pages to hide their older offsets.

3.5.4 Tenant APIs [[3.5.4. Tenant Management API Index]] · 3.5.11 Sales CRM APIs [[3.5.11. Sales CRM API Index]] · 3.5.12 Approvals APIs [[3.5.12. Approvals API Index]] · 3.6.4 Tenant models [[3.6.4. Tenant Management Data Model]] · 3.6.11 CRM models [[3.6.11. Sales CRM Data Model]] · 3.6.12 Approvals models [[3.6.12. Approvals Data Model]] · approved decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]].

## Master module numbering correction

The current module order is Sales CRM11, Approvals12 and System Health13. Older System Health12 master rows/headings are superseded. Existing service page numbers3.4.12 Sales/CRM,3.4.13 System Health and3.4.14 Approvals remain their published section identifiers; module ordinals and historical section offsets are not interchangeable.

## Platform infrastructure model catalogue —

| Page | Scope |
| --- | --- |
| 3.6.13 Platform Infrastructure Data Model [[3.6.13. Platform Infrastructure Data Model]] | scheduled\_job\_leases, rate\_limit\_counters, idempotency\_records, audit\_outbox, plus a cross-reference inventory of Identity-owned identity\_notification\_outbox. This index entry adds no database object or API. |

Existing master entity totals are not recalculated from this inventory alone; table inventory, module ownership and deployed schema require commit-level reconciliation.
