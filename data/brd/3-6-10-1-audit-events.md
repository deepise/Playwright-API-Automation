---
pageId: "89391105"
title: "3.6.10.1. Audit Events"
spaceKey: "MIDAS"
version: 10
lastModified: "2026-12-01T15:20:43.268Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/89391105/3.6.10.1.+Audit+Events"
parentId: "89161729"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.10. Audit"]
modules: ["audit"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.10.1. Audit Events

|  |
| --- |

# Document: `audit_events`

# 1\. Document Name

`audit_events`

* * *

# 2\. Purpose

The `audit_events` Cosmos document stores one immutable record for a significant auditable action that occurred anywhere in the platform.

It answers:

```text
WHAT happened?

WHEN did it happen?

WHO or WHAT initiated it?

WHO was affected?

WHICH tenant / region / branch did it belong to?

WHICH module generated it?

WHICH business resource was affected?

WHAT fields changed?

DID the operation succeed, fail, or get denied?

WHICH request / session / device / IP was involved?

WHICH other events belong to the same business workflow?
```

Examples include:

```text
User Login Succeeded

User Login Failed

MFA Verification Failed

Password Changed

Role Assigned

Permission Revoked

Access Denied

User Suspended

Notification Template Updated

Notification Preference Changed

Sensitive Audit Search Performed

Audit Event Viewed

Audit Export Requested

System-Triggered Lifecycle Change
```

The document is the authoritative immutable compliance/security history.

It is not intended to replace:

```text
Operational SQL History

Application Logs

Provider Logs

Tracing

Metrics

Login Attempt State

Notification Delivery Attempts

Business Entity Current State
```

* * *

# 3\. Data Store

Persistence:

```text
Azure Cosmos DB for NoSQL
```

Logical container:

```text
audit_events
```

Initial capacity mode:

```text
SERVERLESS
```

Partition path:

```text
/partition_key
```

Partition value:

```text
<tenant-or-platform>|<yyyyMM>
```

Examples:

```text
tenant-123|202609

tenant-456|202609

platform|202609
```

* * *

# 4\. Cosmos Document Structure

Recommended document structure:

```json
{
  "id": "3f2b6c1e-8d4a-4f0b-9a57-2c1d7e9b4a10",
  "event_id": "3f2b6c1e-8d4a-4f0b-9a57-2c1d7e9b4a10",
  "schema_version": 1,
  "partition_key": "tenant-123|202609",

  "event_category": "AUTHORIZATION",
  "event_type": "ROLE_ASSIGNED",
  "source_module": "authorization",
  "result": "SUCCESS",

  "occurred_at": "2026-09-25T10:00:00.100Z",
  "recorded_at": "2026-09-25T10:00:02.850Z",

  "actor": {
    "actor_type": "USER",
    "actor_user_id": "user-100",
    "actor_service": null,
    "display_name_masked": "H***** P****",
    "email_encrypted": "<ciphertext>",
    "email_masked": "h***k@example.com"
  },

  "affected_user_id": "user-200",

  "tenant": {
    "tenant_id": "tenant-123",
    "tenant_name": "ABC Bank",
    "region_id": "region-west",
    "region_name": "West",
    "branch_id": "branch-mumbai",
    "branch_name": "Mumbai"
  },

  "resource": {
    "resource_type": "USER_ROLE_ASSIGNMENT",
    "resource_id": "assignment-500"
  },

  "changes": [
    {
      "field": "status",
      "before": "PENDING",
      "after": "ACTIVE"
    }
  ],

  "request_context": {
    "request_id": "req-100",
    "correlation_id": "corr-500",
    "trace_id": "trace-700",
    "session_id": "session-200"
  },

  "client_context": {
    "client_device_id_encrypted": "<ciphertext>",
    "browser": "Microsoft Edge",
    "browser_version": "153",
    "operating_system": "Windows 11",
    "os_version": null,
    "device_type": "DESKTOP",
    "user_agent": "..."
  },

  "network_context": {
    "ip_address_encrypted": "<ciphertext>",
    "ip_address_masked": "203.0.113.xxx",
    "ip_address_hash": "<deterministic-hash>",
    "country": "India",
    "region_state": "Maharashtra",
    "city": "Pune"
  },

  "failure": null,

  "metadata": {
    "role_id": "role-branch-manager",
    "role_code": "BANK_BRANCH_MANAGER",
    "assignment_scope": "BRANCH"
  }
}
```

The actual event contains only context applicable to that event.

Optional objects should not be populated with meaningless empty values merely to match the full example.

* * *

# 5\. Root Property Definition

| Property | Type | Required | Indexed | Description |
| --- | --- | --- | --- | --- |
| `id` | `string` | Yes | Yes | Cosmos document identifier; same value as `event_id` |
| `event_id` | `string` | Yes | No\* | Globally unique event identity generated before publication |
| `schema_version` | `number` | Yes | No | Audit document schema version |
| `partition_key` | `string` | Yes | Yes / Partition Key | Synthetic `<tenant-or-platform>\\\|<yyyyMM>` partition value |
| `event_category` | `string` | Yes | Yes | Global Audit event category |
| `event_type` | `string` | Yes | Yes | Module-specific event type |
| `source_module` | `string` | Yes | Yes | Module/service that generated the event |
| `result` | `string` | Yes | Yes | `SUCCESS`, `FAILED`, or `DENIED` |
| `occurred_at` | ISO-8601 UTC string | Yes | Yes | Time the business/security action actually occurred |
| `recorded_at` | ISO-8601 UTC string | Yes | Yes | Time the event was persisted in Cosmos |
| `actor` | object | Yes | Partially | Actor responsible for the event |
| `affected_user_id` | `string \\\| null` | No | Yes | User affected by the action, where applicable |
| `tenant` | object | No | Partially | Tenant/region/branch snapshot |
| `resource` | object | No | Partially | Business resource affected by the event |
| `changes` | array | No | No | Changed-field details only |
| `request_context` | object | No | Partially | Request/correlation/session context |
| `client_context` | object | No | No | Browser/device context |
| `network_context` | object | No | No\*\* | IP and geographic context |
| `failure` | object | No | No | Normalized failure/denial context |
| `metadata` | object | No | No | Additional small module-specific context |

`*` `id` already represents the event identity, so a separate index on `event_id` is unnecessary unless query requirements later require it.

`**` Individual network properties should remain unindexed unless a concrete query requirement is approved.

Audit's writer stores `tenant: null` for platform-level events. Readers must treat an omitted `tenant` and `tenant: null` identically.

* * *

# 6\. Event Identity

Every event must have one globally unique source-generated identity:

```text
event_id
```

Use the same value for:

```text
id
```

and:

```text
event_id
```

Example:

```text
id       = 018ff9b8-3c4f-7c62-a9c5-2be57de60782

event_id = 018ff9b8-3c4f-7c62-a9c5-2be57de60782
```

```text
id       = 3f2b6c1e-8d4a-4f0b-9a57-2c1d7e9b4a10

event_id = 3f2b6c1e-8d4a-4f0b-9a57-2c1d7e9b4a10
```

Insert after the example:

Current producers emit UUIDv4 ids, which are not time-ordered. Any non-blank id of at most 255 characters without `/ \ ? #` is valid. Cosmos enforces `id` uniqueness only within a partition; `(partition_key, id)` is unique. Two distinct documents with the same id visible to one reader are an integrity failure (500/0000 on read).

Conceptually:

```text
Business Transaction
        ↓
Generate event_id
        ↓
Persist Durable Audit Publication Intent
        ↓
Publish
        ↓
Cosmos id = event_id
```

This identity must remain unchanged across:

```text
Retries

Dead-Letter Replay

Publisher Restart

Consumer Restart
```

* * *

# 7\. Idempotency

Audit publication is:

```text
At Least Once
```

Therefore duplicate delivery is possible.

Audit ingestion must be idempotent.

Example:

```text
Publisher sends EVT100
        ↓
Cosmos successfully persists EVT100
        ↓
Publisher times out before receiving success
        ↓
Publisher retries EVT100
```

Result:

```text
One immutable Audit document
```

not:

```text
Two Audit documents
```

A retry must use the same:

```text
event_id
+
partition_key
```

Because Cosmos document identity is unique within the logical partition, a replay targeting the same:

```text
id
+
partition_key
```

is treated as duplicate publication.

Do not generate a new event ID during retry.

* * *

# 8\. Schema Version

Every event requires:

```text
schema_version
```

Initial value:

```text
1
```

Example:

```json
{
  "schema_version": 1
}
```

Schema evolution rules:

```text
Do not rewrite historical events

Do not migrate every old document simply because the schema evolves

Readers should understand supported schema versions

Breaking document changes require a new schema version
```

* * *

# 9\. Partition Key Generation

Partition value:

```text
<tenant-or-platform>|<yyyyMM>
```

Tenant event:

```text
tenant-123|202609
```

Platform event:

```text
platform|202609
```

The month is calculated from:

```text
occurred_at
```

not:

```text
recorded_at
```

This keeps the event in the logical period in which the auditable action occurred.

Example:

```text
occurred_at:
2026-09-30T23:59:59.900Z

recorded_at:
2026-10-01T00:00:02.100Z
```

Partition:

```text
tenant-123|202609
```

not:

```text
tenant-123|202610
```

* * *

# 10\. Platform-Level Partitioning

For events without a tenant:

```text
tenant_id = null
```

Partition tenant component:

```text
platform
```

Example:

```text
platform|202609
```

Typical platform events include:

```text
Super Admin platform configuration

Global security changes

System jobs

Platform-wide configuration

Cross-tenant administrative activity
```

Do not create a fake tenant record merely to represent platform scope.

* * *

# 11\. Event Category

`event_category` uses:

```text
AUDIT_EVENT_CATEGORY
```

Examples:

```text
IDENTITY

AUTHORIZATION

USER_MANAGEMENT

TENANT_MANAGEMENT

NOTIFICATION

AUDIT
```

The category is the global Audit taxonomy.

It should not contain the full event name.

Correct:

```text
event_category = AUTHORIZATION
event_type = ROLE_ASSIGNED
```

Avoid:

```text
event_category = AUTHORIZATION.ROLE_ASSIGNED
```

* * *

# 12\. Event Type

`event_type` is module-specific.

Examples:

```text
LOGIN_SUCCEEDED

LOGIN_FAILED

ROLE_ASSIGNED

ROLE_REVOKED

ACCESS_DENIED

TEMPLATE_UPDATED

USER_PREFERENCE_CHANGED

AUDIT_SEARCH_PERFORMED
```

The producing module owns its event-type constant.

Conceptually:

```text
event_category
        +
event_type
        ↓
AUTHORIZATION.ROLE_ASSIGNED
```

Audit does not redefine every module's event types centrally.

* * *

# 13\. Source Module

`source_module` identifies:

```text
Which module/service physically produced the Audit event?
```

Examples:

```text
identity

authorization

notifications

audit

users
```

This remains separate from:

```text
event_category
```

Example:

A future orchestration service could potentially emit:

```text
event_category = AUTHORIZATION

source_module = approval
```

if that semantic distinction becomes legitimate.

Do not assume both values must always be identical.

* * *

# 14\. Event Result

Allowed values come from:

```text
AUDIT_EVENT_RESULT
```

Initial values:

```text
SUCCESS

FAILED

DENIED
```

### `SUCCESS`

The significant operation completed successfully.

### `FAILED`

The operation was attempted but failed.

Examples:

```text
LOGIN_FAILED

MFA_FAILED

ROLE_ASSIGNMENT_FAILED
```

### `DENIED`

The platform intentionally rejected the operation because access/policy requirements were not satisfied.

Examples:

```text
ACCESS_DENIED

STEP_UP_MFA_REQUIRED
```

where applicable to the event semantics.

* * *

# 15\. Actor Structure

Recommended structure:

```json
{
  "actor": {
    "actor_type": "USER",
    "actor_user_id": "user-100",
    "actor_service": null,
    "display_name_masked": "H***** P****",
    "email_encrypted": "<ciphertext>",
    "email_masked": "h***k@example.com"
  }
}
```

Actor types come from:

```text
AUDIT_ACTOR_TYPE
```

Values:

```text
USER

SYSTEM

SERVICE
```

* * *

# 16\. `USER` Actor

For a user-triggered action:

```text
actor_type = USER
```

Require:

```text
actor_user_id
```

Example:

```json
{
  "actor_type": "USER",
  "actor_user_id": "user-100",
  "actor_service": null
}
```

Optional snapshot information may include:

```text
display_name_masked

email_encrypted

email_masked
```

where appropriate.

* * *

# 17\. `SYSTEM` Actor

For platform automation:

```text
actor_type = SYSTEM
```

Typical example:

```text
Temporary role assignment expired automatically
```

Structure:

```json
{
  "actor_type": "SYSTEM",
  "actor_user_id": null,
  "actor_service": null
}
```

The platform-wide:

```text
SYSTEM_ACTOR
```

constant may be used as appropriate by the publishing infrastructure.

* * *

# 18\. `SERVICE` Actor

For service/worker-initiated activity:

```text
actor_type = SERVICE
```

Example:

```json
{
  "actor_type": "SERVICE",
  "actor_user_id": null,
  "actor_service": "NOTIFICATION_WORKER"
}
```

Typical values might include:

```text
NOTIFICATION_WORKER

AUDIT_ARCHIVE_JOB

IDENTITY_SECURITY_JOB
```

Service identifiers must be stable technical names.

Do not place secrets or deployment instance identifiers into:

```text
actor_service
```

* * *

# 19\. Affected User

`affected_user_id` is optional and first-class.

It answers:

```text
Which user was acted upon?
```

Example:

```text
HR Head U100 assigns role to U200
```

Result:

```text
actor.actor_user_id = U100

affected_user_id = U200
```

Self-service:

```text
User U100 changes own password
```

Result:

```text
actor.actor_user_id = U100

affected_user_id = U100
```

System:

```text
SYSTEM expires U200 temporary role
```

Result:

```text
actor.actor_type = SYSTEM

affected_user_id = U200
```

Do not hide affected-user identity only inside:

```text
metadata
```

because it is an approved Audit search dimension.

* * *

# 20\. Tenant Context

Recommended structure:

```json
{
  "tenant": {
    "tenant_id": "tenant-123",
    "tenant_name": "ABC Bank",
    "region_id": "region-west",
    "region_name": "West",
    "branch_id": "branch-mumbai",
    "branch_name": "Mumbai"
  }
}
```

All properties are optional individually according to scope.

Examples:

Tenant-level:

```text
tenant_id
tenant_name

region_id = null
branch_id = null
```

Region-level:

```text
tenant_id
tenant_name
region_id
region_name

branch_id = null
```

Branch-level:

```text
tenant_id
tenant_name
region_id
region_name
branch_id
branch_name
```

* * *

# 21\. Tenant Name Snapshots

Audit should store both:

```text
tenant_id
+
tenant_name
```

where context is available.

Likewise:

```text
region_id
+
region_name
```

and:

```text
branch_id
+
branch_name
```

Reason:

```text
IDs
    → stable correlation/querying

Names
    → historical readability
```

If:

```text
ABC Bank
```

is renamed later, the historical Audit event should still reflect the name known at event time.

Audit must not depend on live Tenant Management records for historical readability.

* * *

# 22\. Resource Context

Recommended structure:

```json
{
  "resource": {
    "resource_type": "USER_ROLE_ASSIGNMENT",
    "resource_id": "assignment-500"
  }
}
```

Examples:

```text
USER / U100

ROLE / ROLE100

PERMISSION / PERM100

USER_ROLE_ASSIGNMENT / URA500

NOTIFICATION_TEMPLATE / NT100

TENANT / T100
```

Both properties should generally appear together.

Do not introduce:

```text
parent_resource_type

parent_resource_id
```

until a concrete query requirement exists.

* * *

# 23\. Changes Model

Audit preserves:

```text
Changed Fields Only
```

using:

```text
changes[]
```

Example:

```json
{
  "changes": [
    {
      "field": "status",
      "before": "ACTIVE",
      "after": "SUSPENDED"
    },
    {
      "field": "valid_until",
      "before": null,
      "after": "2026-10-25T10:00:00Z"
    }
  ]
}
```

Do not persist complete entity snapshots unless a future event has a specific approved compliance requirement.

* * *

# 24\. Change Entry Structure

Each change entry should contain:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `field` | `string` | Yes | Stable technical field/property name |
| `before` | JSON scalar/object/null | Yes | Sanitized previous value |
| `after` | JSON scalar/object/null | Yes | Sanitized resulting value |

`before` or `after` may legitimately be:

```text
null
```

Example creation/grant:

```json
{
  "field": "status",
  "before": null,
  "after": "ACTIVE"
}
```

Example removal:

```json
{
  "field": "expires_at",
  "before": "2026-10-30T00:00:00Z",
  "after": null
}
```

* * *

# 25\. Sensitive Change Handling

Before Audit publication, change values must be validated and sanitized. `changes[]` holds validated plaintext and has no encrypted representation in this release. Ingestion's rejection of prohibited personal data and secrets is unchanged. Permitted non-sensitive changes are returned through the established safe response projection. Sensitive changes support, if introduced later, requires a separately documented storage and disclosure contract.

Never store change values containing:

```text
Password

Password Hash

Historical Password Hash

OTP

Access Token

Refresh Token

Invitation Token

Password Reset Token

Push Token

Private Key

Client Secret

API Key

Connection String

Provider Credential
```

Example prohibited change:

```json
{
  "field": "password_hash",
  "before": "...",
  "after": "..."
}
```

Correct:

```text
Do not include that changed field value in Audit.
```

Where useful, the event may record a non-sensitive semantic change instead:

```json
{
  "field": "credential_version",
  "before": 4,
  "after": 5
}
```

* * *

# 26\. Actor Email Protection

Where actor email context is useful, store:

```text
email_encrypted

email_masked
```

Example:

```json
{
  "email_encrypted": "<encrypted-value>",
  "email_masked": "h***k@example.com"
}
```

Do not store:

```text
email_plaintext
```

in the Audit document.

Authorized Super Admin/security workflows may decrypt:

```text
email_encrypted
```

through the approved platform encryption capability.

Lower-privileged consumers receive:

```text
email_masked
```

only.

Email is not an Audit lookup key.

Use:

```text
actor_user_id
```

or:

```text
affected_user_id
```

for user searches.

Therefore no:

```text
email_hash
```

is currently required.

* * *

# 27\. Display Name Protection

Audit stores:

```text
display_name_masked
```

where a historical actor-name snapshot is required.

Example:

```text
H***** P****
```

Also preserve:

```text
actor_user_id
```

Do not persist encrypted full display name unless a later compliance requirement specifically needs it.

* * *

# 28\. Request Context

Recommended structure:

```json
{
  "request_context": {
    "request_id": "req-100",
    "correlation_id": "corr-500",
    "trace_id": "trace-700",
    "session_id": "session-200"
  }
}
```

All values are optional depending on event source.

For a user HTTP request, most may be present.

For a background job:

```text
request_id
session_id
```

may be:

```text
null
```

while:

```text
correlation_id
```

may still be provided.

* * *

# 29\. Correlation ID

`correlation_id` provides cross-module workflow reconstruction.

Example:

```text
Invite User
        ↓
IDENTITY.USER_INVITED
        ↓
AUTHORIZATION.ROLE_ASSIGNED
        ↓
NOTIFICATION.NOTIFICATION_CREATED
```

All events may contain:

```text
correlation_id = CORR100
```

A correlation ID is not an authorization boundary.

It is a traceability identifier.

* * *

# 30\. Session ID

`session_id` remains a plain opaque identifier because:

```text
By session_id
```

is an approved Audit search pattern.

It must not contain:

```text
Session secret

JWT

Access token

Refresh token
```

It is only the internal session identifier.

* * *

# 31\. Client Context

Recommended structure:

```json
{
  "client_context": {
    "client_device_id_encrypted": "<ciphertext>",
    "browser": "Microsoft Edge",
    "browser_version": "153",
    "operating_system": "Windows 11",
    "os_version": null,
    "device_type": "DESKTOP",
    "user_agent": "..."
  }
}
```

Allowed plaintext contextual information:

```text
Browser

Browser Version

Operating System

OS Version

Device Type

User-Agent
```

`client_device_id` must be protected using the existing platform encryption capability.

* * *

# 32\. Client Device Identifier

Store:

```text
client_device_id_encrypted
```

Do not store:

```text
client_device_id_plain
```

unless future security requirements explicitly change.

The encrypted field should use the platform encryption utility and externally managed key material.

Audit does not own encryption keys.

* * *

# 33\. User-Agent

`user_agent` may be stored in plaintext for security/investigation context.

It should not be treated as:

```text
Strong device identity
```

because user-agent strings can change and can be spoofed.

Normalized fields:

```text
browser

browser_version

operating_system

os_version

device_type
```

are preferred for display/filtering where needed.

The raw value remains contextual evidence only.

* * *

# 34\. Network Context

Recommended structure:

```json
{
  "network_context": {
    "ip_address_encrypted": "<ciphertext>",
    "ip_address_masked": "203.0.113.xxx",
    "ip_address_hash": "<deterministic-hash>",
    "country": "India",
    "region_state": "Maharashtra",
    "city": "Pune"
  }
}
```

* * *

# 35\. IP Representations

Audit stores three IP representations.

### `ip_address_encrypted`

Contains:

```text
Encrypted complete normalized IP address
```

Used only by privileged investigation workflows during the configured full-IP access window.

* * *

### `ip_address_masked`

Contains a human-readable protected form.

IPv4 example:

```text
203.0.113.xxx
```

IPv6 masking should use one standardized platform approach.

* * *

### `ip_address_hash`

Contains:

```text
Deterministic protected hash / keyed digest
```

that permits long-term correlation such as:

```text
Do multiple historical events originate
from the same original IP?
```

without revealing the original address.

The deterministic implementation must use the approved platform cryptographic utility/keying strategy.

Do not use an unsalted/non-keyed plain SHA hash of IP addresses.

* * *

# 36\. Full IP Access Window

Configurable policy:

```text
AUDIT_FULL_IP_ACCESS_DAYS
```

Recommended initial value:

```text
90
```

During that period:

```text
Authorized Super Admin / Security workflows
    → may decrypt ip_address_encrypted
```

After it:

```text
Consumers
    → receive ip_address_masked
       and ip_address_hash only
```

Because the Audit document is immutable:

```text
Do not update the Audit record at day 90.
```

The policy is enforced at:

The IP hash, like the full IP, is disclosed only when `AUDIT.SENSITIVE_DATA.READ` with fresh MFA evaluates ALLOW (3.5.2.I3 Evaluate Authorization), and never in search results.

```text
Audit query/projection/service layer
```

not by modifying the stored document.

* * *

# 37\. Geographic Context

Allowed:

```text
country

region_state

city
```

Not stored:

```text
latitude

longitude
```

Geo data is optional.

It represents:

```text
Observed network/security context
```

rather than authoritative physical user location.

Never infer precise physical location from weak context and record it as fact.

* * *

# 38\. Failure Context

For `FAILED` or `DENIED` events, optional failure context may be stored.

Recommended structure:

```json
{
  "failure": {
    "reason_code": "ACCOUNT_LOCKED",
    "message": "Authentication was rejected because the account is locked."
  }
}
```

Preferred:

```text
reason_code
```

should be a stable module-defined technical reason.

`message` must be:

```text
Sanitized

Non-secret

Suitable for compliance/security review
```

Do not store raw stack traces or provider responses inside the Audit event.

The read APIs publish `failure.reasonCode` only when the stored `reason_code` is in the explicit allow-list of safe reason codes for the event's `(source_module, event_type)`; otherwise it is omitted. `failure.message` is never published.

* * *

# 39\. Metadata

`metadata` supports small event-specific context that does not justify a universal first-class Audit property.

Example:

```json
{
  "metadata": {
    "role_id": "role-100",
    "role_code": "BANK_BRANCH_MANAGER",
    "scope_type": "BRANCH"
  }
}
```

Another:

```json
{
  "metadata": {
    "mfa_method": "EMAIL_OTP",
    "step_up": true
  }
}
```

Metadata must remain:

```text
Small

Structured

Sanitized

Domain-specific
```

* * *

# 40\. Metadata Must Not Become a Generic Dump

Do not store:

```text
Entire DTO

Entire Request Body

Entire Response Body

Entire Database Entity

Full Provider Response

Arbitrary Application Object
```

inside:

```text
metadata
```

Every metadata property should have a clear Audit purpose.

If a property becomes a frequent platform-wide search/filter field, promote it to a first-class schema property through a deliberate schema-version change.

* * *

# 41\. Payload Limits

Recommended initial limits:

```text
AUDIT_MAX_EVENT_SIZE_KB = 64

AUDIT_MAX_METADATA_SIZE_KB = 16

AUDIT_MAX_CHANGES_SIZE_KB = 32
```

Expected typical event:

```text
4–8 KB
```

These limits protect:

```text
Cosmos RU

Storage

Index size

Network transfer

Publisher reliability
```

Oversized optional context should be rejected/reduced before publication.

Never silently truncate a mandatory compliance field.

* * *

# 42\. Immutability

After successful persistence:

```text
audit_events
```

must never be mutated through normal application functionality.

Allowed:

```text
CREATE
```

Not allowed:

```text
UPDATE

PATCH

REPLACE
```

Delete is allowed only through approved:

```text
Archive + Retention Lifecycle
```

processing.

No business API should expose:

```text
PUT /audit-events/:id

PATCH /audit-events/:id

DELETE /audit-events/:id
```

* * *

# 43\. Event Correction

If a publisher emits an incorrect Audit event, do not mutate the stored event.

If a future requirement requires correction semantics, model them as:

```text
new corrective Audit event
```

that references the original event.

Do not introduce this feature until there is a concrete compliance requirement.

For Phase 1:

```text
Stored event remains immutable.
```

* * *

# 44\. Retention

Initial policy:

```text
Active Cosmos Retention:
5 years

Archive Retention:
2 years

Total:
7 years
```

All retention durations must be configurable.

Audit history remains retained even when:

```text
User is deleted/deactivated

Tenant is offboarded

Source resource no longer exists
```

according to applicable retention policy.

* * *

# 45\. Active-to-Archive Transition

When an Audit event crosses active retention:

```text
Eligible Event
        ↓
Archive Batch
        ↓
Write to Azure Blob
        ↓
Verify Successful Archive
        ↓
Delete from Cosmos
```

Never:

```text
Delete from Cosmos
        ↓
Attempt Archive
```

Archive verification must precede active-store deletion.

* * *

# 46\. Archive Storage

Archive:

```text
Azure Blob Storage
```

Recommended organization:

```text
audit/
    <year>/
        <month>/
            <tenant-or-platform>/
```

Example:

```text
audit/2026/09/tenant-123/
```

Recommended format:

```text
JSON Lines / NDJSON
```

with compression:

```text
.jsonl.gz
```

Archived events remain immutable.

* * *

# 47\. Archive Query Behavior

Archived Audit records are:

```text
Not included in normal real-time Audit search APIs.
```

Phase 2 retrieval:

```text
Authorized archive request
        ↓
Locate archive
        ↓
Prepare requested period
        ↓
Secure temporary download
or
Approved delivery mechanism
```

Archive retrieval itself must be audited.

* * *

# 48\. Archive Deletion

After:

```text
2 years archived
```

the archived data becomes eligible for controlled permanent deletion.

Conceptually:

```text
5 Years Cosmos
+
2 Years Blob Archive
        ↓
Delete
```

Deletion must be performed only by approved retention processing.

No manual application user should directly delete historical Audit events.

* * *

# 49\. Cosmos TTL

Do not use Cosmos TTL as the authoritative 5-year deletion mechanism.

Reason:

```text
Archive must successfully complete
before active data is deleted.
```

Automatic TTL could bypass that guarantee.

Retention should therefore be job/workflow-managed.

TTL may be reconsidered later only if the archive guarantee remains preserved.

* * *

# 50\. Query Patterns

Initial search/filter dimensions:

```text
Tenant

Actor User

Affected User

Event Type

Event Category

Source Module

Resource Type

Resource ID

Correlation ID

Session ID

Occurred At Range

Result
```

All normal Audit queries should require a bounded period.

Typical periods:

```text
Last 24 Hours

Last 7 Days

Last 30 Days

Quarter

1 Year

Specific Year

Custom Time Window
```

* * *

# 51\. Tenant-Scoped Queries

A Bank user should query partitions belonging only to:

```text
their tenant
```

Example:

```text
tenant-123|202609

tenant-123|202608

tenant-123|202607
```

for a multi-month query.

Tenant context must be derived from authenticated/authorized context.

Do not accept an arbitrary tenant ID from a Bank user and trust it without Authorization enforcement.

* * *

# 52\. Cross-Tenant Queries

Super Admin may query:

```text
multiple tenant partitions
+
platform partitions
```

for the requested period.

Cross-tenant access must use a separate explicit privileged application/repository path.

Examples:

```text
searchTenantAudit(...)
```

versus:

```text
searchAcrossTenants(...)
```

Cross-tenant access itself is a sensitive Audit action and must produce an Audit event.

Cross-tenant access requires `AUDIT.CROSS_TENANT.READ` with fresh MFA, authorized through 3.5.2.I1 Authorize Operation before any cross-tenant query runs. Search requests all tenants only with an explicit `tenantScope=ALL`; an omitted `tenantId` means the caller's normal, non-escalated scope and is never read as all tenants.

* * *

# 53\. Recommended Indexing

Index fields that correspond to approved query dimensions:

```text
partition_key

event_category

event_type

source_module

result

affected_user_id

occurred_at

recorded_at
```

Within nested objects:

```text
actor.actor_user_id

tenant.tenant_id

resource.resource_type

resource.resource_id

request_context.correlation_id

request_context.session_id
```

Required additions: `/actor/actor_type/?`; composite indexes `(/occurred_at, /id, /partition_key)` ascending and descending.

* * *

# 54\. Fields Normally Excluded From Broad Indexing

Unless a future query explicitly requires them, exclude or limit indexing for:

```text
changes/*

metadata/*

actor.email_encrypted

actor.email_masked

actor.display_name_masked

client_context.client_device_id_encrypted

client_context.user_agent

network_context.ip_address_encrypted

network_context.ip_address_masked

network_context.ip_address_hash

network_context.country

network_context.region_state

network_context.city

failure.message
```

The exact Cosmos indexing policy should be validated with representative load/query testing before production rollout.

* * *

# 55\. Why Changed Fields Are Not Broadly Indexed

`changes` is intended for:

```text
Display

Investigation Context

Compliance History

Export
```

not arbitrary database querying.

Indexing every:

```text
changes[].field

changes[].before

changes[].after
```

would increase:

```text
Write RU

Index size

Storage
```

without an approved search requirement.

If change-field searching becomes a genuine future requirement, introduce it deliberately rather than indexing the entire array now.

* * *

# 56\. Audit Search Isolation

Audit query service must enforce:

```text
Authorization

Tenant Isolation

Sensitive-Field Projection

Full-IP Access Window

Encrypted PII Access

Date Range Limits
```

The Cosmos repository must not return raw documents directly to external API clients.

Required flow:

```text
Cosmos Audit Document
        ↓
Audit Application Service
        ↓
Authorization
        ↓
Sensitive Data Projection
        ↓
Response DTO
```

* * *

# 57\. Sensitive Data Projection

Examples:

Super Admin / explicitly privileged security user:

```text
Email:
May decrypt full value where authorized

IP:
May decrypt full value only within investigation window
```

Platform Support:

```text
Email:
email_masked

IP:
ip_address_masked
```

Bank Auditor:

```text
Tenant-specific events only

Masked PII according to granted permission
```

Sensitive-field visibility must be Authorization-driven.

Do not expose ciphertext itself to normal API consumers.

Platform Support (PLATFORM-scoped `AUDIT.READ` without `AUDIT.CROSS_TENANT.READ`) sees platform-level events only. Super Admin decryption requires `AUDIT.SENSITIVE_DATA.READ` with fresh MFA, evaluated through 3.5.2.I3; without it the masked values are returned.

* * *

# 58\. Audit Access Is Audited

Sensitive Audit actions produce their own Audit events.

Examples:

```text
AUDIT_SEARCH_PERFORMED

AUDIT_EVENT_VIEWED

AUDIT_EXPORT_REQUESTED

AUDIT_EXPORT_COMPLETED
```

For a list/search returning:

```text
1,000 records
```

create:

```text
1 AUDIT_SEARCH_PERFORMED event
```

not:

```text
1,000 AUDIT_EVENT_VIEWED events
```

An explicit single-event details view may generate:

```text
AUDIT_EVENT_VIEWED
```

according to Audit access policy.

* * *

# 59\. Durable Publication

Business modules must not directly persist:

```text
audit_events
```

to Cosmos.

Required flow:

```text
Business Module
        ↓
Shared Audit Contract
        ↓
Durable Publication Intent / Outbox
        ↓
Audit Publisher
        ↓
Audit Ingestion
        ↓
Cosmos DB
```

Cosmos unavailability must not normally roll back the originating business transaction.

Audit publication must still be durable.

* * *

# 60\. Publication Retry

When Cosmos persistence fails transiently:

```text
Retry
```

according to infrastructure policy.

If retries are exhausted:

```text
Dead-Letter
        ↓
Operational Alert
        ↓
Replay
```

Replay uses the original:

```text
event_id

partition_key
```

to retain idempotency.

Audit event loss must be considered a high-severity operational failure.

* * *

# 61\. `occurred_at` vs `recorded_at`

Both timestamps are required.

Example:

```text
occurred_at:
2026-09-25T10:00:00.100Z

recorded_at:
2026-09-25T10:00:02.850Z
```

This reflects approximately:

```text
2.75 seconds
```

of Audit ingestion delay.

Monitoring may calculate:

```text
recorded_at - occurred_at
```

as an Audit publication-latency metric.

* * *

# 62\. Timestamp Standard

All Audit timestamps:

```text
UTC

ISO 8601

Offset/zone explicit
```

Example:

```text
2026-09-25T10:00:00.100Z
```

Do not persist:

```text
Server Local Time

Browser Local Time

Unqualified Date Strings
```

as authoritative Audit timestamps.

* * *

# 63\. Example — Successful Login

```json
{
  "id": "evt-login-100",
  "event_id": "evt-login-100",
  "schema_version": 1,
  "partition_key": "tenant-123|202609",

  "event_category": "IDENTITY",
  "event_type": "LOGIN_SUCCEEDED",
  "source_module": "identity",
  "result": "SUCCESS",

  "occurred_at": "2026-09-25T08:00:00.100Z",
  "recorded_at": "2026-09-25T08:00:00.850Z",

  "actor": {
    "actor_type": "USER",
    "actor_user_id": "user-100",
    "actor_service": null,
    "display_name_masked": "H***** P****",
    "email_encrypted": "<ciphertext>",
    "email_masked": "h***k@example.com"
  },

  "affected_user_id": "user-100",

  "tenant": {
    "tenant_id": "tenant-123",
    "tenant_name": "ABC Bank",
    "region_id": null,
    "region_name": null,
    "branch_id": null,
    "branch_name": null
  },

  "resource": {
    "resource_type": "USER_SESSION",
    "resource_id": "session-100"
  },

  "changes": [],

  "request_context": {
    "request_id": "req-100",
    "correlation_id": "corr-100",
    "trace_id": "trace-100",
    "session_id": "session-100"
  },

  "client_context": {
    "client_device_id_encrypted": "<ciphertext>",
    "browser": "Microsoft Edge",
    "browser_version": "153",
    "operating_system": "Windows 11",
    "os_version": null,
    "device_type": "DESKTOP",
    "user_agent": "..."
  },

  "network_context": {
    "ip_address_encrypted": "<ciphertext>",
    "ip_address_masked": "203.0.113.xxx",
    "ip_address_hash": "<deterministic-hash>",
    "country": "India",
    "region_state": "Maharashtra",
    "city": "Pune"
  },

  "failure": null,

  "metadata": {
    "authentication_method": "PASSWORD_MFA"
  }
}
```

* * *

# 64\. Example — Failed Login

For an unauthenticated attempt, there may be no known actor user.

```json
{
  "id": "evt-login-101",
  "event_id": "evt-login-101",
  "schema_version": 1,
  "partition_key": "platform|202609",

  "event_category": "IDENTITY",
  "event_type": "LOGIN_FAILED",
  "source_module": "identity",
  "result": "FAILED",

  "occurred_at": "2026-09-25T08:05:00.100Z",
  "recorded_at": "2026-09-25T08:05:00.650Z",

  "actor": {
    "actor_type": "USER",
    "actor_user_id": null,
    "actor_service": null,
    "display_name_masked": null,
    "email_encrypted": null,
    "email_masked": null
  },

  "affected_user_id": null,

  "tenant": null,

  "resource": null,

  "changes": [],

  "request_context": {
    "request_id": "req-101",
    "correlation_id": "corr-101",
    "trace_id": "trace-101",
    "session_id": null
  },

  "client_context": {
    "client_device_id_encrypted": "<ciphertext>",
    "browser": "Microsoft Edge",
    "browser_version": "153",
    "operating_system": "Windows 11",
    "os_version": null,
    "device_type": "DESKTOP",
    "user_agent": "..."
  },

  "network_context": {
    "ip_address_encrypted": "<ciphertext>",
    "ip_address_masked": "203.0.113.xxx",
    "ip_address_hash": "<deterministic-hash>",
    "country": "India",
    "region_state": "Maharashtra",
    "city": "Pune"
  },

  "failure": {
    "reason_code": "INVALID_CREDENTIALS",
    "message": "Authentication failed."
  },

  "metadata": {}
}
```

Do not include:

```text
Submitted password

Raw login identifier

OTP

Credential hash
```

in the event.

* * *

# 65\. Example — Role Assignment

```json
{
  "id": "evt-role-100",
  "event_id": "evt-role-100",
  "schema_version": 1,
  "partition_key": "tenant-123|202609",

  "event_category": "AUTHORIZATION",
  "event_type": "ROLE_ASSIGNED",
  "source_module": "authorization",
  "result": "SUCCESS",

  "occurred_at": "2026-09-25T10:00:00.100Z",
  "recorded_at": "2026-09-25T10:00:01.200Z",

  "actor": {
    "actor_type": "USER",
    "actor_user_id": "user-hr-head",
    "actor_service": null,
    "display_name_masked": "R**** P****",
    "email_encrypted": "<ciphertext>",
    "email_masked": "r***l@example.com"
  },

  "affected_user_id": "user-200",

  "tenant": {
    "tenant_id": "tenant-123",
    "tenant_name": "ABC Bank",
    "region_id": "region-west",
    "region_name": "West",
    "branch_id": "branch-mumbai",
    "branch_name": "Mumbai"
  },

  "resource": {
    "resource_type": "USER_ROLE_ASSIGNMENT",
    "resource_id": "assignment-500"
  },

  "changes": [
    {
      "field": "status",
      "before": null,
      "after": "ACTIVE"
    },
    {
      "field": "valid_until",
      "before": null,
      "after": "2026-10-25T10:00:00Z"
    }
  ],

  "request_context": {
    "request_id": "req-500",
    "correlation_id": "corr-500",
    "trace_id": "trace-500",
    "session_id": "session-500"
  },

  "failure": null,

  "metadata": {
    "role_id": "role-branch-manager",
    "role_code": "BANK_BRANCH_MANAGER",
    "scope_type": "BRANCH",
    "temporary_assignment": true
  }
}
```

* * *

# 66\. Example — System-Triggered Expiry

```json
{
  "id": "evt-role-expiry-100",
  "event_id": "evt-role-expiry-100",
  "schema_version": 1,
  "partition_key": "tenant-123|202610",

  "event_category": "AUTHORIZATION",
  "event_type": "ROLE_ASSIGNMENT_EXPIRED",
  "source_module": "authorization",
  "result": "SUCCESS",

  "occurred_at": "2026-10-25T10:00:00Z",
  "recorded_at": "2026-10-25T10:00:10Z",

  "actor": {
    "actor_type": "SYSTEM",
    "actor_user_id": null,
    "actor_service": null,
    "display_name_masked": null,
    "email_encrypted": null,
    "email_masked": null
  },

  "affected_user_id": "user-200",

  "tenant": {
    "tenant_id": "tenant-123",
    "tenant_name": "ABC Bank",
    "region_id": "region-west",
    "region_name": "West",
    "branch_id": "branch-mumbai",
    "branch_name": "Mumbai"
  },

  "resource": {
    "resource_type": "USER_ROLE_ASSIGNMENT",
    "resource_id": "assignment-500"
  },

  "changes": [
    {
      "field": "status",
      "before": "ACTIVE",
      "after": "EXPIRED"
    }
  ],

  "request_context": {
    "request_id": null,
    "correlation_id": "corr-expiry-job-20261025",
    "trace_id": null,
    "session_id": null
  },

  "failure": null,

  "metadata": {
    "expiry_reason": "VALIDITY_WINDOW_ELAPSED"
  }
}
```

* * *

# 67\. Example — Audit Search

```json
{
  "id": "evt-audit-search-100",
  "event_id": "evt-audit-search-100",
  "schema_version": 1,
  "partition_key": "tenant-123|202609",

  "event_category": "AUDIT",
  "event_type": "AUDIT_SEARCH_PERFORMED",
  "source_module": "audit",
  "result": "SUCCESS",

  "occurred_at": "2026-09-25T11:00:00Z",
  "recorded_at": "2026-09-25T11:00:00.800Z",

  "actor": {
    "actor_type": "USER",
    "actor_user_id": "auditor-100",
    "actor_service": null,
    "display_name_masked": "A***** U***",
    "email_encrypted": "<ciphertext>",
    "email_masked": "a***r@example.com"
  },

  "affected_user_id": null,

  "tenant": {
    "tenant_id": "tenant-123",
    "tenant_name": "ABC Bank",
    "region_id": null,
    "region_name": null,
    "branch_id": null,
    "branch_name": null
  },

  "resource": {
    "resource_type": "AUDIT_SEARCH",
    "resource_id": null
  },

  "changes": [],

  "request_context": {
    "request_id": "req-audit-100",
    "correlation_id": "corr-audit-100",
    "trace_id": "trace-audit-100",
    "session_id": "session-auditor-100"
  },

  "failure": null,

  "metadata": {
    "scope": "TENANT",
    "targetTenantId": "tenant-123",
    "from": "2026-09-24T00:00:00.000Z",
    "to": "2026-09-25T11:00:00.000Z",
    "filters": { "eventCategory": "AUTHORIZATION" },
    "page": 1,
    "limit": 20,
    "resultCount": 20,
    "totalCount": 142
  }
}
```

Do not store an entire unbounded query object if it can contain sensitive/arbitrary values.

Persist only the approved sanitized search context.

* * *

# 68\. Tenant Isolation Rules

For Bank users:

```text
tenant context
        ↓
Authorization
        ↓
Query only tenant-specific partition keys
```

Bank users must never gain cross-tenant access merely by supplying:

```text
tenant_id
```

in an API query.

For Super Admin:

```text
Explicit cross-tenant permission
        ↓
Explicit cross-tenant repository method
        ↓
Bounded time range
        ↓
Cross-partition query
```

Cross-tenant search is itself auditable.

* * *

# 69\. Developer Guidelines

## Generate Event Identity Before Publication

Generate:

```text
event_id
```

before durable publication so every retry carries the same identity.

* * *

## Build Partition Key Deterministically

Use:

```text
tenant-or-platform
+
occurred_at yyyyMM
```

Do not generate partition keys randomly.

* * *

## Never Write Directly From Business Modules to Cosmos

Use:

```text
AuditEventContract
        ↓
AuditPublisher
```

Business modules should not import Cosmos repositories.

* * *

## Sanitize Before Durable Publication

Do not rely only on the Cosmos persistence layer to remove prohibited secrets.

Sensitive-data protection should happen before the event enters durable publication infrastructure.

* * *

## Audit Is Not Logging

Do not publish:

```text
debug messages

stack traces

arbitrary exceptions

every HTTP request

every database call
```

as Audit events.

* * *

## Audit Significant Outcomes

Publish events for:

```text
Security-sensitive operations

Administrative changes

Authorization changes

Identity/security lifecycle

Sensitive reads

Significant failed/denied attempts

Compliance-relevant business actions
```

* * *

## Do Not Audit Every Ordinary Read

Routine reads belong in application telemetry/logging, not immutable Audit.

* * *

## Do Not Store Request/Response Bodies

Publish selected sanitized business context instead.

* * *

## Use Changed Fields Only

Do not serialize full entity snapshots into:

```text
changes
```

* * *

## Do Not Expose Raw Cosmos Documents

Use an application projection layer to enforce:

```text
Tenant Isolation

PII Masking

IP Access Window

Encryption Access

Authorization
```

* * *

## Keep Archive Separate

Normal Audit queries target Cosmos only.

Archive access is a separate on-demand workflow.

* * *

## Preserve Historical Names

Where applicable store tenant/region/branch display-name snapshots so historical events remain understandable after master-data changes.

* * *

## Keep Queries Time-Bounded

All normal Audit searches must include:

```text
from

to
```

to avoid uncontrolled five-year cross-partition scans.

* * *

## Keep Metadata Small

If a new metadata property becomes frequently queried across modules, consider promoting it to a first-class property in a future schema version.

* * *

# 70\. Security Requirements

Audit is security-sensitive data.

Access must use:

```text
Authentication

Authorization

Tenant Isolation

Least Privilege

Sensitive-Field Projection

Encryption

Audit-of-Audit Access
```

Cosmos credentials must not be exposed to frontend clients.

Only backend Audit infrastructure may access the Audit container.

* * *

# 71\. Encryption Requirements

Protected Audit fields use the existing platform encryption utility.

Key material is injected from:

```text
Azure Key Vault
```

or the approved platform secret provider.

Cosmos must never contain:

```text
Encryption Key

Key Vault Secret

Raw Application Secret
```

alongside encrypted data.

Encryption/key rotation must not require rewriting every Audit event where the existing platform encryption design supports key-version-aware decryption.

* * *

# 72\. Data Classification Summary

| Data | Storage Treatment |
| --- | --- |
| User ID | Plain opaque identifier |
| Affected User ID | Plain opaque identifier |
| Tenant/Region/Branch IDs | Plain opaque identifiers |
| Tenant/Region/Branch Names | Plain snapshot |
| Email | Encrypted + masked |
| Display Name | Masked snapshot |
| Full IP | Encrypted |
| Masked IP | Plain |
| Deterministic IP correlation value | Protected deterministic hash/digest |
| Country/State/City | Plain |
| Browser / OS / Device Type | Plain |
| Client Device ID | Encrypted |
| Session ID | Plain opaque identifier |
| Password / OTP / Token / Secret | Never stored |
| Request/Response Body | Never stored |

* * *

# 73\. Document Summary

```text
Document:
audit_events

Store:
Azure Cosmos DB for NoSQL

Container:
audit_events

Primary Key:
id

Event Identity:
id = event_id

Partition Key:
/partition_key

Partition Value:
<tenant-or-platform>|<yyyyMM>

Schema Version:
Required

Immutable:
Yes

Updates:
Not Allowed

Application Deletes:
Not Allowed

Active Retention:
5 Years Configurable

Archive:
Azure Blob Storage

Archive Retention:
2 Years Configurable

Archive Search:
On-Demand / Export Only

Capacity Mode:
Serverless Initially

Typical Event Size:
4–8 KB

Maximum Event:
64 KB

Changed State:
Changed Fields Only

Tenant Isolation:
Required

Cross-Tenant:
Super Admin / Explicit Permission Only

PII:
Protected According to Field Classification

Full IP:
Encrypted + Masked + Deterministic Hash

Request / Response Bodies:
Not Stored

Publication:
Durable Asynchronous

Delivery Guarantee:
At Least Once

Idempotency:
Required

Cross-Module Correlation:
Supported

Sensitive Audit Access:
Audited
```

* * *

# 74\. Final Principle

The Audit event should contain enough immutable, sanitized context to independently answer:

```text
WHAT happened?

WHO did it?

WHO was affected?

WHERE did it apply?

WHAT changed?

WHEN did it occur?

WHAT was the result?

HOW can related events be correlated?
```

without turning the Audit store into:

```text
A second operational database

A copy of every entity

A request/response archive

A secret store

A logging platform
```

The design therefore remains:

```text
Significant Action
        ↓
Module-Specific Event Semantics
        ↓
Shared Audit Context
        ↓
Redaction / Protection
        ↓
Durable Publication
        ↓
Immutable audit_events Document
        ↓
Active Compliance Search
        ↓
Archive
        ↓
Controlled Retention Deletion
```

## Request context, session network transitions and GeoIP — approved amendment

> **Info**
>
> **Approved request-context, SESSION\_IP\_CHANGED and GeoIP design —** 2026-10-21

2.4 Audit document. request\_context.device\_id is added (server device UUID). It is a linkable account/session identifier, kept distinct from client\_device\_id\_encrypted (the client-supplied installation id), and disclosed only through the existing scoped Audit read rules. request\_context.trace\_id is now filled. IP protection is unchanged: encrypted full value, masked form, keyed HMAC with key version; full IP visible 90 days to AUDIT.SENSITIVE\_DATA.READ with fresh MFA; retention 5 years active + 2 years archive (3.4.11.1 §19–22, §35–36).

3.6 Content. Network context = the new IP, protected as in 2.4, with geography per section 4; request context per section 2. Event-specific metadata, with explicit publish-time validation and read-side registration for this event only (generic metadata rules are not loosened):

- previousIpMasked: string, 1–45 characters; the masked form of the previous IP. Visible to any reader allowed to read the event.

- previousIpHash: string, "<keyVersion>:<64 lower-case hex>", maximum 85 characters (key version 1–20 alphanumeric characters; AUDIT\_IP\_HMAC\_KEY\_VERSION is constrained to that length). It is privileged: projected only under the same disclosure policy as network.ipHash (AUDIT.SENSITIVE\_DATA.READ with fresh MFA, decided through 3.5.2.I3), and returning it counts as a sensitive reveal in the reader's own AUDIT\_EVENT\_VIEWED access event. Registering the key in the metadata allow-list does not expose it to ordinary readers: publish-time validation, read-side registration and privileged field projection are three separate controls.

- firstSeenAt: ISO-8601 UTC; the server's transition-observation time, not proof that this IP was never seen before. The previous full IP is not duplicated. Earlier events may help reconstruct a session's network history, but full-IP recovery depends on retention, disclosure policy and event availability and is not guaranteed.

| Metadata key | New-event publish validation | Read projection |
| --- | --- | --- |
| previousIpMasked | Required; string1–45; existing Audit masker output | Permitted scoped event reader |
| previousIpHash | Required; ^\[A-Za-z0-9\]{1,20}:\[a-f0-9\]{64}$; max85 including colon | Same privilege/fresh-MFA as network.ipHash; sensitiveDataRevealed + mandatory AUDIT\_EVENT\_VIEWED |
| firstSeenAt | Required; valid server UTC ISO8601 string, max35; observation timestamp | Permitted scoped event reader |

4.4 Result. country = ISO 3166-1 alpha-2; region\_state = first subdivision's English name; city = English name. Labels are deterministic (English names only). Partial results are kept. network\_context.geo\_source = the dataset release (e.g. "dbip-city-lite-2026-10") when at least one enabled geo field was derived; otherwise null. Get Audit Event exposes it read-only as geo.source. Locations are approximate and never used for security decisions.

3.6.10.1 Audit Events: request\_context.device\_id (string, nullable), request\_context.trace\_id (filled), network\_context.geo\_source (string ≤ 40, nullable). No index change; no backfill (geography is never derived retroactively). 3.6.10 summarizes and links this change. Get Audit Event: geo.source (read-only); request deviceId under the existing scoped disclosure; SESSION\_IP\_CHANGED metadata: previousIpMasked and firstSeenAt for any permitted reader, previousIpHash only under the network.ipHash privileged projection (3.6).

Optional additive document fields; older missing values remain readable, without backfill. New server device IDs are UUID strings, max36; geo\_source max40. New derived countries are ISO alpha-2 codes, e.g.IN. Preserve existing schema-version compatibility; no index-policy change is required for these non-query fields.

- Request context: authenticated, unauthenticated and background population; no fabricated values; trusted-override rules (including refresh-supplied context); snapshot persisted in the outbox and used by the relay (no ALS reads at ingestion).

- Session IP change: canonical equivalence (IPv6 forms, IPv4-mapped IPv6); null-previous initialization without event; one committed transition under concurrent same-IP observations; A→B→A yields two events; observation commits independently of a failing handler; refresh observation commits only with a successful refresh; transition and outbox entry roll back together; no update of expired/revoked/invalid sessions; /me and refresh do not extend idle expiry; renewal no longer writes the IP.

- Disclosure: previousIpHash absent for ordinary readers, present for privileged readers with fresh MFA, and counted as a sensitive reveal; previousIpMasked visible to permitted readers; publish-time rejection of malformed or over-length values.

- Geo: disabled switch and field gates; non-public addresses; no match; partial results; stale dataset used with warning; missing or corrupt file (no reader); lookup failure; reader-reload failure keeps last-known-good; SHA-256 mismatch rejected; no coordinates persisted; geo\_source only when a field is derived.

- Refresh: bounded download, redirect, timeout and decompression caps; pinned schema fixture; partial sample records accepted; conditional create (no overwrite); failed refresh keeps last-known-good.

- Reported separately: local validation, GitHub CI, deployed verification, real Azure Blob and Cosmos provider checks, and measured peak memory during the reader swap.

References: Identity constants [[3.3.2.1. Code Constants]] · Identity I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]] · Audit utilities and GeoIP runbook [[3.4.11.1. Audit Module Utilities]] · Audit Events model · Audit configuration [[3.3.11.2. Non-Secret Config]] · Audit Viewer [[2.8.20. Audit Event Viewer]].

### Additive stored-context example

Field fragment only; the unchanged document contract still requires its full event identity, classification, actor and other mandatory fields. A missing source is not a fabricated location.

```json
{
  "request_context": {
    "device_id": "7ed1b478-f3d8-466f-9216-3e10eaa33001",
    "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736",
    "session_id": "7ed1b478-f3d8-466f-9216-3e10eaa32001"
  },
  "network_context": {
    "geo_source": null
  }
}
```

## User Management Audit source-module naming —

User Management’s source module renamed from `USER_MANAGEMENT` to `users`; category unchanged. The producer/metadata allow-list key form is `users:<eventType>`, for example `users:USER_DEACTIVATION_COMPLETED`. `USER_MANAGEMENT` remains valid where it names the Audit category, a registered resource type, a permission namespace or a dependency owner. This is a source-module contract correction; it does not rename those identifiers.

## Final refusal Audit amendment v2 —

**Approved development contract; implementation amendment NOT STARTED / NOT VERIFIED by this publication.** This v2 amendment supersedes the earlier provisional refusal amendment on this page. No public appCode, HTTP API count or exposure changes. Existing implementation status is retained; it does not establish implementation of this amendment. Source paths and code-reading assertions are supplied by the implementation session, not independently checked or executed here. Planned tests remain NOT RUN until evidence is recorded.

### D. Exact projection registry and producer availability

D1. Three separate controls: (1) publish-time event/payload validation (producer requirements); (2) metadata registration per (sourceModule, eventType); (3) failure.reasonCode registration per (sourceModule, eventType). Exact keys (users, authorization), no wildcards, failure.message never exposed. Read-side registration does not authorize new publication or wiring of unused services or routes. The registry is an internal projection contract, not a discovery API.

D2. Read-side behaviour: every metadata key is optional in projection. A missing, invalid, over- length or non-matching value is omitted; the rest of the event still returns; it is never an error for the event. Producer requirements are stated separately below.

D3. Exact validation rules (new shared constants in the projection; existing rows unchanged): UUID\_ID string, exactly 36 chars, ^\[0-9A-Fa-f\]{8}-\[0-9A-Fa-f\]{4}-\[0-9A-Fa-f\]{4}-\[0-9A-Fa-f\]{4}-\[0-9A-Fa-f\]{12}$ (all ids here are SQL uniqueidentifier values) PERMISSION\_CODE string, max 150, ^\[A-Z\]\[A-Z0-9\_\]\*(\\.\[A-Z\]\[A-Z0-9\_\]\*)+$ (syntactic only; it does not prove the permission exists in the catalogue) ISO\_TIMESTAMP existing isoTimestamp kind, value as toISOString(): YYYY-MM-DDTHH:mm:ss.sssZ ENUM exact listed values, case-sensitive Projection limits unchanged: depth 3, 32 keys, 512-char strings. This changes projection only, not POST /authorization/check input validation (a matching value is syntactically valid only).

UUID\_ID, PERMISSION\_CODE, ISO\_TIMESTAMP and ENUM above are explicit schema labels for the new registrations. Existing registrations are unchanged: this does not globally replace their ID bounds or require all historical identifiers to be UUIDs. Each new SQL-ID field is exactly 36 characters under UUID\_ID. ISO\_TIMESTAMP uses the existing validated kind and canonical UTC toISOString form, including milliseconds. Result/path annotations below describe producer payloads and availability; every metadata key is optional during projection. Invalid or absent values are omitted without failing the readable event.

| Exact event key / result | Metadata schema and producer requirements | Closed failureReasonCodes | Reported producer availability |
| --- | --- | --- | --- |
| `users:USER_REPORTING_LINE_CHANGE_REFUSED`<br>Result: DENIED | proposedManagerUserId: UUID\_ID; producer optional | -   `OUTSIDE_AUTHORITY`<br>    <br>- `MANAGER_OUTSIDE_AUTHORITY`<br>    <br>- `PROTECTED_TARGET`<br>    <br>- `ROLE_UNAVAILABLE`<br>    <br>- `MANAGER_NOT_ELIGIBLE`<br>    <br>- `REPORTS_INCOMPATIBLE`<br>    <br>- `NO_ELIGIBLE_MANAGER`<br>    <br>Added 2026-12-01 (Jira IB-29), PO-approved: REPORTS\_INCOMPATIBLE and NO\_ELIGIBLE\_MANAGER. | New refusal event; implementation pending. Update User and reused invited-identity placement only, after rollback. |
| `users:DEPARTMENT_CHANGE_REFUSED`<br>Result: DENIED | None | -   `SALES_DEPARTMENT_PROTECTED`<br>    <br>- `FIXED_SALES_ROLE_MAPPING_PROTECTED` | New refusal event; implementation pending. Actual protected Department/mapping conditions only. |
| `authorization:ACCESS_DENIED`<br>Result: DENIED | requiredPermission: PERMISSION\_CODE; producer always sets it | -   `PERMISSION_MISSING`<br>    <br>- `SCOPE_MISSING`<br>    <br>- `SCOPE_MISMATCH`<br>    <br>- `PERMISSION_INACTIVE`<br>    <br>- `ASSIGNMENT_NOT_YET_EFFECTIVE`<br>    <br>- `ASSIGNMENT_PENDING`<br>    <br>- `ASSIGNMENT_EXPIRED`<br>    <br>- `ASSIGNMENT_REVOKED`<br>    <br>- `ROLE_INACTIVE`<br>    <br>- `TARGET_ROLE_NOT_ASSIGNABLE`<br>    <br>- `TARGET_ROLE_INACTIVE`<br>    <br>- `ROLE_ASSIGNMENT_RULE_MISSING`<br>    <br>- `NOT_PERMITTED` | Engine path live (HTTP); administration publishDenied path has no HTTP caller. New Update User recording step pending; NOT\_PERMITTED is Audit-only and only for the genuinely collapsed Update User outcome. |
| `authorization:STEP_UP_MFA_REQUIRED`<br>Result: DENIED | requiredPermission: PERMISSION\_CODE; producer always sets it | -   `STEP_UP_MFA_REQUIRED` | Engine path live (HTTP); administration publishDenied path has no HTTP caller. Explicit Update User refusal-recording step pending. |
| `authorization:ROLE_ASSIGNED`<br>Result: SUCCESS / DENIED / FAILED | roleId: UUID\_ID (always); sourceType: ENUM {INVITATION, ADMIN\_ASSIGNMENT, TEMPORARY\_DELEGATION, SYSTEM\_BOOTSTRAP} (always); validUntil: ISO\_TIMESTAMP (producer: SUCCESS, optional) | -   `PENDING_DISABLED`<br>    <br>- `TEMPORARY_DISABLED`<br>    <br>- `FUTURE_DISABLED`<br>    <br>- `INVALID_VALIDITY_WINDOW`<br>    <br>- `ALREADY_EXPIRED`<br>    <br>- `SCOPE_REQUIRED`<br>    <br>- `SCOPE_TYPE_DISABLED`<br>    <br>- `MULTIPLE_SCOPES_DISABLED`<br>    <br>- `DUPLICATE_ASSIGNMENT`<br>    <br>- `ROLE_NOT_FOUND`<br>    <br>- `ROLE_INACTIVE`<br>    <br>- `CUSTOM_ROLES_DISABLED`<br>    <br>- `MULTIPLE_ROLES_DISABLED`<br>    <br>- `TARGET_ROLE_NOT_ASSIGNABLE`<br>    <br>- `TARGET_ROLE_INACTIVE`<br>    <br>- `PERMISSION_MISSING`<br>    <br>- `SCOPE_MISSING`<br>    <br>- `ROLE_ASSIGNMENT_RULE_MISSING`<br>    <br>- `SCOPE_MISMATCH`<br>    <br>- `STEP_UP_MFA_REQUIRED` | SUCCESS live: HTTP assign, invitation, Update User. DENIED and FAILED only via administration service (no HTTP caller), per implementation-session inventory. Assignment step-up stays ROLE\_ASSIGNED / DENIED / STEP\_UP\_MFA\_REQUIRED; never duplicate it with a second step-up event. |
| `authorization:ROLE_ASSIGNMENT_SCOPE_ADDED`<br>Result: SUCCESS / FAILED | userRoleAssignmentId: UUID\_ID; scopeType: ENUM {PLATFORM, TENANT, REGION, BRANCH, SELF}. Producer SUCCESS only; FAILED carries no metadata. | -   `ASSIGNMENT_NOT_FOUND`<br>    <br>- `ASSIGNMENT_CLOSED`<br>    <br>- `SCOPE_TYPE_DISABLED`<br>    <br>- `MULTIPLE_SCOPES_DISABLED` | SUCCESS live; FAILED live on HTTP path. |
| `authorization:ROLE_ASSIGNMENT_RULE_CREATED`<br>Result: SUCCESS / FAILED | assignerRoleId: UUID\_ID; targetRoleId: UUID\_ID; scopeRule: ENUM {ANY\_SCOPE, WITHIN\_ASSIGNED\_SCOPE, SAME\_TENANT, SAME\_SCOPE, CHILD\_SCOPE}. FAILED producer payload is exactly these three keys, no createdBy, per reported Omit<NewRoleAssignmentRule,'createdBy'> mapping. | -   `ASSIGNER_ROLE_NOT_FOUND`<br>    <br>- `TARGET_ROLE_NOT_FOUND`<br>    <br>- `PROTECTED_TARGET_ROLE` | SUCCESS and FAILED live (HTTP). Payload source: role-assignment-rule.service.ts:146–155, 456–460; domain/role-assignment-rule.repository.ts:26–30, as reported. |
| `authorization:ROLE_ASSIGNMENT_RULE_CHANGED`<br>Result: SUCCESS / FAILED | assignerRoleId, targetRoleId: UUID\_ID; scopeRule: same ENUM as rule-created; previousRuleId: UUID\_ID (producer SUCCESS only); previousScopeRule: same ENUM (producer SUCCESS and FAILED). | -   `ASSIGNER_ROLE_NOT_FOUND`<br>    <br>- `TARGET_ROLE_NOT_FOUND`<br>    <br>- `PROTECTED_TARGET_ROLE` | SUCCESS and FAILED only via administration service; no HTTP caller. |
| `authorization:PERMISSION_GRANTED`<br>Result: SUCCESS / FAILED | roleId, permissionId: UUID\_ID; permissionCode: PERMISSION\_CODE (producer optional, HTTP command SUCCESS path only) | -   `ROLE_NOT_FOUND`<br>    <br>- `PROTECTED_ROLE`<br>    <br>- `ROLE_INACTIVE`<br>    <br>- `CUSTOM_ROLES_DISABLED`<br>    <br>- `CUSTOM_ROLE_PERMISSIONS_DISABLED`<br>    <br>- `PERMISSION_NOT_FOUND`<br>    <br>- `PERMISSION_INACTIVE` | SUCCESS live (HTTP command); FAILED only through legacy administration path. |
| `authorization:PERMISSION_REVOKED`<br>Result: SUCCESS / FAILED | roleId, permissionId: UUID\_ID; permissionCode: PERMISSION\_CODE (producer optional) | -   `ROLE_NOT_FOUND`<br>    <br>- `PROTECTED_ROLE`<br>    <br>- `PERMISSION_NOT_FOUND`<br>    <br>- `CRITICAL_PERMISSION` | SUCCESS live (HTTP command); FAILED only through legacy administration path. |

ACCESS\_DENIED has exactly 13 registered reasons, including the restricted NOT\_PERMITTED fallback. SECURITY\_POLICY\_BLOCKED is not registered because no producer currently emits it; add it only with its producer, contract and tests. ROLE\_ASSIGNED has exactly 20 registered reasons. No reason is implicitly shared between event types.

Read-side registration does not authorize new publication, wiring of unused services, new routes or a discovery API. No wildcard registrations. Never expose failure.message. A syntactically valid permission code is not proof of catalogue existence; malformed/over-length permission metadata is omitted, without changing POST /authorization/check input validation.

Rolled-back role-replacement events are not resurrected. No additional FAILED ROLE\_ASSIGNED event is introduced for Update User in this slice, conditional on proving T13. Preserve all existing Audit, Identity, users:USER\_DEACTIVATION\_COMPLETED, tenants, sales-crm and approvals registrations.

Source locations supplied by the implementation session: authorization-decision-engine.ts:344–375; authorization-administration.service.ts:653–674, 684–702; assignment-lifecycle.service.ts:595–603, 668–693; assignment-scope.service.ts:285–333; role-assignment-rule.service.ts:133–155, 301–336, 456–460; role-permission.service.ts:163–182, 223–243; role-permission-command.service.ts:166–174, 334–340. Source reachability and payload inventory are reported code-reading evidence, not independent test or deployment evidence from this publication.

Canonical ownership/reason mapping: 3.3.4.1 §5 final refusal Audit amendment v2 [[3.3.4.1. User Management Code Constants]]. Exact projection registrations: 3.5.10.2 final refusal Audit amendment v2 [[3.5.10.2. Get Audit Event]].

### Illustrative permitted-reader response fragment

The existing full envelope/DTO remains authoritative. No failure.message is returned and optional fields are not fabricated.

```json
{
  "data": {
    "eventCategory": "USER_MANAGEMENT",
    "eventType": "USER_REPORTING_LINE_CHANGE_REFUSED",
    "sourceModule": "users",
    "result": "DENIED",
    "actor": {
      "actorType": "USER",
      "actorId": "7ed1b478-f3d8-466f-9216-3e10eaa31001"
    },
    "affectedUser": {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa32001"
    },
    "resource": {
      "resourceType": "USER",
      "resourceId": "7ed1b478-f3d8-466f-9216-3e10eaa32001"
    },
    "metadata": {
      "proposedManagerUserId": "7ed1b478-f3d8-466f-9216-3e10eaa33001"
    },
    "failure": {
      "reasonCode": "MANAGER_OUTSIDE_AUTHORITY"
    }
  }
}
```
