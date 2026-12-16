---
pageId: "96862249"
title: "3.5.9.9. Request Notification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-10-31T21:57:40.324Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/96862249/3.5.9.9.+Request+Notification"
parentId: "90832897"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.9. Notification API Index"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.9.9. Request Notification

**Contract reconciliation —** 2026-10-11

|  |
| --- |

# 1\. Contract Name

Request Notification

* * *

# 2\. Purpose

The Request Notification contract allows another trusted backend module to request an immediate notification through the Notifications module.

It is responsible for:

```text
Accepting business communication intent

Validating notification type

Validating source context

Validating audience selectors

Validating template variables

Validating requested channels where supplied

Validating priority override where supplied

Validating optional expiry

Applying source-scoped idempotency

Persisting the concrete notification occurrence

Persisting audience intent

Preserving structured navigation context

Preserving source resource correlation

Recording the requesting actor where applicable

Submitting the notification for asynchronous processing

Returning durable acceptance information
```

It does not synchronously:

```text
Resolve all final recipients

Resolve current user preferences

Resolve final channel eligibility

Render all recipient/channel content

Send EMAIL through Azure ACS

Send PUSH through FCM

Wait for provider delivery

Wait for all recipient deliveries to complete
```

* * *

# 3\. Interface Type

```text
Internal Application Contract
```

* * *

# 4\. API Exposure

```text
INTERNAL
```

This is not exposed to frontend applications.

* * *

# 5\. Primary Consumers

Typical callers include:

```text
Identity

Authorization

User Management

Tenant Management

Data Ingestion

Data Aggregation

Data Visualization

Data Export

Audit

Sales / CRM

System Health
```

Examples:

```text
Identity
    → LOGIN_OTP

Identity
    → PASSWORD_RESET

Identity
    → USER_INVITATION

Authorization
    → ROLE_ASSIGNED

Reporting
    → REPORT_READY

Platform
    → SYSTEM_MAINTENANCE
```

* * *

# 6\. Transport

Current modular-monolith transport:

```text
In-Process Application Contract
```

followed by:

```text
Durable Asynchronous Notification Processing
```

Conceptually:

```text
Calling Module
        ↓
NotificationRequestService
        ↓
Persist Notification + Audience Intent
        ↓
Durable Queue / Job Submission
        ↓
Return Accepted Result
        ↓
Notification Worker
```

This is not:

```text
Internal HTTP
```

in the current architecture.

* * *

# 7\. Recommended Entry Point

Use a module-bound Notifications client injected into the caller module. `notifications.create(command)` is an in-process contract, with no HTTP route. The module identity is a stable uppercase domain code (for example `IDENTITY`), injected into a module-bound Notifications client by trusted composition code. It is not a command field. The binding controls ownership and idempotency scope; folder names remain lowercase. No public DTO can override actor or module context. Reconcile historical source-module values without reopening reserved keys; see the decisions page migration rules.

* * *

# 8\. Caller Responsibility

The caller owns:

```text
Why the communication is required

Which logical notification type is requested

Who should conceptually receive it

Business template-variable values

Source event/resource context

Stable idempotency key

Optional priority intent

Optional expiry

Optional requested channels

Optional navigation context
```

The caller must not own:

```text
Provider choice

Template selection

Locale fallback

Recipient email lookup

Push-token lookup

User preference evaluation

Retry policy

Delivery-attempt persistence
```

* * *

# 9\. Notifications Responsibility

Notifications owns:

```text
Notification type validation

Channel policy

Audience persistence

Recipient resolution

Recipient deduplication

Preference evaluation

Mandatory-channel policy

Template resolution

Locale fallback

Rendering

Delivery creation

Provider submission

Retry

Operational delivery history
```

This follows the existing module boundary where source modules request communication intent while Notifications owns the resulting communication lifecycle.

* * *

# 10\. Immediate Notification Only

This contract represents:

```text
Immediate Notification Request
```

Therefore normal creation uses:

```text
scheduled_at = NULL

status = PENDING
```

The `notifications` model explicitly defines a null `scheduled_at` as immediate processing with initial status `PENDING`.

Future-dated notification requests belong to:

```text
3.5.9.10. Schedule Notification
```

* * *

# 11\. Contract Input

```typescript
type NotificationChannel = 'EMAIL' | 'PUSH' | 'IN_APP' | 'SMS' | 'WHATSAPP';
// SMS and WHATSAPP are reserved vocabulary, not enabled by this contract.
// NewNotificationAttachment is the existing Notifications-owned attachment metadata DTO;
// use its approved owner definition, not raw binary content.
// Called on the bound client: notifications.create(command)
interface RequestNotificationCommand {
  notificationType: string               // the type's code, e.g. 'USER_INVITATION'
  idempotencyKey: string                 // required, non-blank, ≤ 200, scoped by bound module
  audiences: NotificationAudienceRequest[] // ≤ 500 selectors
  sourceEventType?: string
  resourceType?: string
  resourceId?: string
  requestedChannels?: NotificationChannel[] // ≤ 5 distinct
  templateVariables?: Record<string, unknown>
  secretVariables?: Record<string, string> // EMAIL-only, encrypted; values excluded from hashing and never replaced on replay
  navigationTarget?: Record<string, unknown>
  priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL' // ≤ the type's maximum
  expiresAt?: Date
  attachments?: NewNotificationAttachment[]
  requestedByUserId?: string             // trusted caller context only, never an HTTP DTO actor override
  // no sourceModule (from the binding), no scheduledAt (use Schedule)
}

interface NotificationAcceptance {
  notificationId: string
  status: 'PENDING' | 'SCHEDULED'         // the accepted status, also on a replay
  accepted: true
  duplicate: boolean
  requestedAt: Date
  correlationId?: string
}
```

Example command, serialized:

```json
{
  "notificationType": "USER_INVITATION",
  "idempotencyKey": "USER_INVITATION:5b0f2f9e-0c55-4d4a-9a61-2b1f3c1c7d10",
  "sourceEventType": "USER_INVITATION",
  "resourceType": "USER_INVITATION",
  "resourceId": "5b0f2f9e-0c55-4d4a-9a61-2b1f3c1c7d10",
  "audiences": [
    {
      "audienceType": "USER",
      "audienceValue": "d92c06bf-7f86-405f-ac6d-a04706bc120c",
      "explicitEmailAddress": "invitee@example.com"
    }
  ],
  "requestedChannels": ["EMAIL"],
  "priority": "CRITICAL",
  "templateVariables": { "firstName": "Rahul", "expiresInHours": "48" },
  "secretVariables": { "invitationUrl": "<secret, never logged>" },
  "expiresAt": "2026-10-13T09:00:00.000Z"
}
```

Example result:

```json
{
  "notificationId": "8b9f0c1e-1c2d-4e5f-9a0b-1c2d3e4f5a6b",
  "status": "PENDING",
  "accepted": true,
  "duplicate": false,
  "requestedAt": "2026-10-11T09:00:00.000Z",
  "correlationId": "2efa93bb-3ab4-42ac-b29e-cac799034e67"
}
```

The attachment metadata DTO is owned by Notification Attachments [[3.6.9.10. Notification Attachments]]. Date fields above are in-process `Date` values; serialized examples use UTC ISO-8601 strings. Adapters rehydrate/validate dates and reject invalid values. `create()` returns an immediate acceptance with `status: PENDING`; `schedule()` narrows it to `SCHEDULED` with its original schedule and expiry. Actor fields originate only in trusted application context.

```typescript
interface RequestNotificationAcceptance extends NotificationAcceptance { status: 'PENDING'; }
```

* * *

# 12\. `notificationType`

Required.

Represents:

```text
WHAT communication should be produced
```

Examples:

```text
LOGIN_OTP

PASSWORD_RESET

USER_INVITATION

ROLE_ASSIGNED

REPORT_READY

SECURITY_ALERT
```

The notification type must resolve to an active configured:

```text
notification_types
```

record.

* * *

# 13\. Notification Type vs Source Event

These are different concepts.

Example:

```text
sourceEventType = REPORT_GENERATED

notificationType = REPORT_READY
```

The source event describes:

```text
WHAT happened in the originating module
```

while the notification type describes:

```text
WHAT communication should be produced
```

The data model explicitly preserves this distinction.

* * *

# 14\. `audiences`

Required.

At least one audience selector must be supplied.

Supported audience types include:

```text
USER

ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

The Notification data model already supports these normalized audience selectors.

* * *

# 15\. Audience Input

```typescript
interface NotificationAudienceRequest {
  audienceType: 'USER' | 'ROLE' | 'TENANT' | 'REGION' | 'BRANCH' | 'ALL_USERS' | 'EXTERNAL_EMAIL'
  audienceValue?: string             // required for every type except ALL_USERS, which must omit it; for EXTERNAL_EMAIL it is the recipient email address
  audienceScope?: {                  // extension: parent ids
    tenantId?: string
    regionId?: string
    branchId?: string
  }
  explicitEmailAddress?: string      // extension, USER only: trusted IDENTITY security-workflow destination, never a generic address override
}
```

| `audienceType` | `audienceValue` | `audienceScope` |
| --- | --- | --- |
| `USER` | user id | none |
| `ROLE` | role id | optional `tenantId`, `regionId`, `branchId` to narrow the role's holders |
| `TENANT` | tenant id | none |
| `REGION` | region id | `tenantId` required |
| `BRANCH` | branch id | `tenantId` and `regionId` required |
| `ALL_USERS` | must be absent | none |

- **Hierarchy.** `audienceScope` makes caller intent explicit. Tenant Management must still resolve and validate parent/child relationships; ids are selectors, not authority. Role scope must be complete and consistent: branch requires region and tenant; region requires tenant. The originating module authorizes the target audience through the appropriate application ports. Never derive ownership from supplied parent ids alone.

- **Errors.** Problems are reported in these field names, for example \`Audience 1: REGION requires

audienceScope.tenantId.`(`NOTIFICATION\_AUDIENCE\_INVALID\`).

- **Storage** is unchanged: Notifications maps each selector onto the `notification_audiences.target_*_id`

columns.

- **Several users.** Several specific users are still several `USER` selectors, never a list inside one

`audienceValue`.

**Explicit email restriction.** Accept `explicitEmailAddress` only through the trusted IDENTITY client for an approved immediate security workflow such as invitation or password-reset delivery. The Identity adapter validates that the address is bound to that workflow's target/context. Other modules and generic USER notifications use the authoritative recipient address. The override is EMAIL-only, never expands audience scope, and is included in stored intent. Keep email values out of logs, Audit and metric labels.

* * *

## 15A. External email audience (EXTERNAL\_EMAIL)

PO ruling M14 and clarification C8 of docs/decisions/2026-10-31-my-page.md and ADR-0064. Implemented on local branch feat/my-page (2026-11-01); local validation only, GitHub CI and deployment unverified. The first caller is Sales CRM's Send Payment Details (3.5.11.23).

- **Audience.** `EXTERNAL_EMAIL` addresses someone who is not a platform user. `audienceValue` is required and is the email address; `audienceScope` and `explicitEmailAddress` must be absent. The address is trimmed and lower-cased, at most 320 characters and a valid email address; the one-recipient rule is applied to the normalised value. No user lookup, role or tenant resolution, preferences or in-app delivery apply.

- **Type flag.** `notification_types.allows_external_recipients BIT NOT NULL DEFAULT 0`. An `EXTERNAL_EMAIL` audience is accepted only for a type with the flag set to 1; `SALES_PAYMENT_DETAILS` (3.7.7.15) is the only flagged type. The flag is seed-owned.

- **EMAIL only.** A request containing an `EXTERNAL_EMAIL` audience may use only the EMAIL channel (`requestedChannels` omitted or exactly `["EMAIL"]`, and the type's default channels must not include another channel).

- **Validation outcomes.** An address that is missing, over 320 characters or not a valid email address is `NOTIFICATION_AUDIENCE_INVALID` (application code 6004, 422). Misuse of the audience is `NOTIFICATION_EXTERNAL_RECIPIENT_NOT_ALLOWED` (application code **6010**, 422, message "External recipient not allowed", internal contract only): a type that is not flagged, a channel other than EMAIL, or `audienceScope` / `explicitEmailAddress` supplied beside it. Problems name the audience position and field (for example "Audience 1: this notification type does not allow external recipients."), never the address.

- **Persistence.** `notification_audiences` accepts the audience type `EXTERNAL_EMAIL` (no target id; the normalised address is kept in `filter_json`, enforced by a check constraint). `notification_recipients.user_id` is nullable beside the new `external_email NVARCHAR(320) NULL`; a check constraint requires exactly one of the two, and the unique rule is two filtered unique indexes, `(notification_id, user_id)` where `user_id IS NOT NULL` and `(notification_id, external_email)` where `external_email IS NOT NULL`. The address is kept in the recipient and delivery rows like any other destination, follows the delivery destination snapshot's retention and masking, and stays out of logs, Audit and metric labels.

- **Idempotency.** Sales CRM uses the key `sales-payment:<targetId>:<recipient>:<sequence>`.

# 16\. Audience Rules

Validate selectors and scoped parent relationships using approved Identity, Authorization and Tenant Management ports. The originating module authorizes the audience; supplied ids do not grant access. `ALL_USERS` omits `audienceValue`; other selectors require it. A scoped role with branch requires region and tenant; region requires tenant. Explicit email is allowed only for a trusted IDENTITY immediate approved security workflow, bound to that workflow target and EMAIL-only. Other modules resolve the authoritative recipient destination.

* * *

# 17\. Multiple Explicit Users

For multiple explicit users:

```text
U100
U200
U300
```

the caller should submit three normalized audience selectors:

```text
USER → U100

USER → U200

USER → U300
```

not:

```text
CSV

Comma-separated string

JSON list inside one audience value
```

The data model explicitly uses normalized audience selectors.

* * *

# 18\. Audience Resolution Timing

Audience intent is persisted now.

Actual dynamic audience membership is resolved later at:

```text
Send Time
```

This applies to:

```text
ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

The existing design explicitly requires send-time audience resolution.

* * *

# 19\. Why Audience Is Not Fully Resolved During Request

Example:

```text
ROLE = BANK_HR_HEAD
```

If membership changes between:

```text
Request Time

and

Processing Time
```

Notifications should use current authoritative membership at actual processing time.

This keeps audience resolution consistent with scheduled-notification behavior.

* * *

# 20\. Recipient Deduplication

One user may match multiple audience selectors.

Example:

```text
ROLE = BANK_HR_HEAD

TENANT = BANK_A
```

User `U100` may match both.

The later recipient-resolution pipeline must produce:

```text
One notification_recipient
```

for that user.

The caller does not perform deduplication itself.

* * *

# 21\. `templateVariables`

Optional as a field, but effectively required when the notification type/template requires placeholders.

Example:

```json
{
  "recipientName": "Rahul",
  "bankName": "ABC Bank",
  "inviterName": "Hardik",
  "invitationUrl": "https://...",
  "expiresAt": "2026-10-03T11:45:00Z"
}
```

The `notifications` entity already stores:

```text
template_variables_json
```

for notification-level runtime values.

* * *

# 22\. Template Variable Validation

Before accepting the notification, validate:

```text
notification_types.required_placeholders_json

+

Applicable template requirements
```

against the supplied variable names.

The data model explicitly requires placeholder validation before acceptance.

* * *

# 23\. Recipient-Specific Variables

The notification-level variable payload should contain values common to the notification occurrence.

Do not attempt to put recipient-specific values for thousands of users into one shared object.

The rendering pipeline must support:

```text
Notification-Level Variables

+

Recipient-Level Variables

+

Resolved Context
```

at processing time.

* * *

# 24\. Sensitive Template Variables

Some notifications may require sensitive runtime values, for example:

```text
OTP

Invitation URL

Password Reset URL
```

The contract may carry them when required for immediate delivery, but they must be treated according to the finalized Notifications sensitive-data policy.

They must not be:

```text
Logged

Audited as plaintext

Included in generic diagnostics

Retained beyond the approved lifecycle
```

* * *

# 25\. `requestedChannels`

Optional.

Represents explicit caller channel intent.

Examples:

```json
["EMAIL"]
```

```json
["PUSH", "IN_APP"]
```

If omitted:

```text
Notifications resolves current ACTIVE default channels
at processing time
```

If supplied:

```text
Notifications validates the requested channels
against current ACTIVE notification_type_channels
```

This matches the channel-resolution model we already locked.

* * *

# 26\. Persistence of Requested Channels

Explicit caller channels must survive asynchronous processing.

Persist them on the concrete notification as:

```text
requested_channels_json
```

with semantics:

```text
NULL
    → no explicit channel override requested

JSON array
    → caller explicitly requested those channels
```

This keeps:

```text
Caller Intent
```

separate from:

```text
Current Channel Configuration
```

and:

```text
Actual Delivery Rows
```

* * *

# 27\. Requested Channel Validation

A caller cannot use:

```text
requestedChannels
```

to bypass Notification policy.

Requested channels must still satisfy:

**Mandatory-channel rule (approved 2026-10-15).**

When a trusted request names channels and omits an ACTIVE mandatory channel of the type, the resolver adds that mandatory channel. It does not reject the request **for that omission**. This is the only relaxation. Every other rule still applies and still rejects or fails as specified:

- invalid channel or type validation (a requested channel with no active mapping is rejected, 3.6.9.2 §12);

- scheduling restrictions;

- priority caps;

- secret-payload rules;

- recipient eligibility.

A mandatory path that is broken (the mapping is INACTIVE, the channel is disabled in the environment, or a mandatory type has no ACTIVE mandatory mapping) is a FAILED delivery with `CHANNEL_NOT_ENABLED`. It never falls back to optional channels and is never `USER_PREFERENCE`.

On this contract, the rejection of a requested channel with no active mapping is §68 Unsupported Requested Channel (`NOTIFICATION_CHANNEL_INVALID`). The same rule applies to 3.5.9.10 Schedule Notification, whose requested channels follow the same semantics as an immediate request.

```text
Configured channel exists

Mapping is ACTIVE

Notification type supports channel

Mandatory policy

User preference

Marketing/consent policy

Expiry
```

* * *

# 28\. Explicit Channels Do Not Mean Final Deliveries

Example:

```text
requestedChannels = [EMAIL, PUSH]
```

does not guarantee:

```text
EMAIL delivery created

PUSH delivery created
```

because later send-time policy may determine:

```text
EMAIL eligible

PUSH suppressed by user preference
```

or vice versa.

* * *

# 29\. `priority`

Optional.

Supported:

```text
LOW

NORMAL

HIGH

CRITICAL
```

If omitted:

```text
Use notification_types.default_priority
```

The data model allows a concrete notification to use a permitted priority override.

* * *

# 30\. Priority Override Policy

| Notification type | Maximum priority |
| --- | --- |
| `LOGIN_OTP` | `CRITICAL` |
| `ACTIVATION_OTP` | `CRITICAL` — **approved future metadata**, applied when the type is added; not currently seeded or usable |
| `PASSWORD_RESET` | `CRITICAL` |
| `USER_INVITATION` | `CRITICAL` |
| `SECURITY_ALERT` | `CRITICAL` |
| `PASSWORD_CHANGED` | `HIGH` |
| `APPROVAL_REQUESTED` | `HIGH` |
| `SYSTEM_MAINTENANCE` | `HIGH` |
| `USER_WELCOME` | `NORMAL` |
| `APPROVAL_APPROVED` | `NORMAL` |
| `APPROVAL_REJECTED` | `NORMAL` |
| `REPORT_READY` | `NORMAL` |
| `BROADCAST_MESSAGE` | `NORMAL` |
| `MARKETING_CAMPAIGN` | `LOW` |

- **Storage.** The cap is stored in `notification_types.max_priority` (`NVARCHAR(20) NULL`). CHECKs

keep it a known priority and never below `default_priority`. The type seeder writes and reconciles it, and defaults are unchanged.

- **Missing cap.** A type with no stored maximum is capped at its own default.

- **Release order.** Apply the follow-up schema migration and reconcile/verify caps for all existing types before enabling enforcing application instances. Verify LOGIN\_OTP, PASSWORD\_RESET and USER\_INVITATION accept CRITICAL. Run seeding during a controlled rollout before traffic is switched; a window that refuses Identity authentication/recovery messages is unacceptable. Unknown custom types with a missing cap still use their own default. ACTIVATION\_OTP remains future metadata until its type/channel/template prerequisites exist.

* * *

# 31\. `expiresAt`

Optional.

Represents:

```text
After what point is the notification no longer meaningful to deliver?
```

Examples:

```text
OTP

Invitation

Approval Reminder

Time-Sensitive Alert
```

The underlying model already supports `expires_at`.

* * *

# 32\. Expiry Validation

For an immediate notification:

```text
expiresAt > current UTC
```

must hold when expiry is supplied.

Reject:

```text
expiresAt <= current UTC
```

because the notification would already be expired at creation time.

* * *

# 33\. Expiry Processing

If processing later reaches:

```text
current UTC >= expiresAt
```

Notifications must not create new deliveries.

The notification may transition to:

```text
EXPIRED
```

according to lifecycle policy.

* * *

# 34\. `navigationTarget`

Optional structured navigation context.

Example:

```json
{
  "targetType": "REPORT_DETAILS",
  "resourceType": "REPORT",
  "resourceId": "R100",
  "action": "VIEW"
}
```

This is stored as:

```text
navigation_target_json
```

The model explicitly prefers structured navigation over raw frontend URLs.

* * *

# 35\. Navigation Target Is Not Authorization

A navigation target tells the frontend:

```text
Where this notification relates to
```

It does not grant permission to the target resource.

The destination API must independently enforce authorization.

* * *

# 36\. `sourceModule`

The module identity is a stable uppercase domain code (for example `IDENTITY`), injected into a module-bound Notifications client by trusted composition code. It is not a command field. The binding controls ownership and idempotency scope; folder names remain lowercase. No public DTO can override actor or module context. Reconcile historical source-module values without reopening reserved keys; see the decisions page migration rules.

* * *

# 37\. `sourceEventType`

Optional but strongly recommended when the notification resulted from a named business/system event.

Examples:

```text
USER_INVITED

MFA_CHALLENGE_CREATED

ROLE_ASSIGNED

REPORT_GENERATED

MAINTENANCE_SCHEDULED
```

* * *

# 38\. `resourceType` / `resourceId`

Optional pair.

Examples:

```text
USER_INVITATION / invitation-id

REPORT / report-id

APPROVAL_REQUEST / approval-id
```

These support:

```text
Navigation

Correlation

Troubleshooting

Idempotency reasoning

Audit context
```

The source module remains authoritative for the actual resource.

* * *

# 39\. Resource Validation

Recommended:

```text
resourceId supplied
    → resourceType required
```

Avoid ambiguous resource IDs without context.

The Notifications module does not need to synchronously load the business resource merely to prove that it exists unless a specific notification type requires it.

* * *

# 40\. `idempotencyKey`

Required, non-blank, at most 200 characters and free of secrets. Scope by the trusted bound module. A unique database constraint provides concurrent replay safety; never accept check-then-insert alone.

* * *

# 41\. Idempotency Key Examples

Preferred stable business keys:

```text
APPROVAL_REQUEST:A100:REQUESTED

REPORT:R500:READY

USER_INVITATION:I200:SENT

MFA_CHALLENGE:M100:OTP
```

Prefer:

```text
Stable Business Event Key
```

over:

```text
Random Retry UUID
```

when a natural key exists.

* * *

# 42\. Idempotency Scope

The uniqueness model is:

```text
source_module
+
idempotency_key
```

The data model recommends a filtered unique index on this pair.

This prevents collisions between different source modules that happen to use the same string.

* * *

# 43\. Idempotent Retry Behavior

The intent is the SHA-256 of the canonical JSON of:

- the notification type;

- the normalized audiences, compared as the stored selectors they map to (explicit address canonicalized using Identity’s approved email normalization; sorted);

- `sourceEventType`, `resourceType` and `resourceId`;

- the requested channels (sorted set);

- the requested priority (not the type default);

- the non-secret template variables (keys sorted, dates ISO-8601);

- the navigation target;

- the attachment references (sorted);

- `expiresAt`;

- `scheduledAt`.

- **Excluded.** Secret values, the requesting user, the idempotency key, the source module and

correlation ids.

- **Storage.** The hash is stored in `notifications.request_intent_hash`.

- **Hash-format compatibility.** Canonical JSON must be a versioned, stable implementation format. The reported pre-ND20 names (`notificationTypeCode`, `channels`, `target*Id`) may be retained internally so existing hashes still match; public command names follow ND20. A field rename alone must not invalidate an equivalent replay. Include all recipient-specific non-secret variables as well as global variables, and define omitted/null handling consistently.

- **Legacy rows without a hash.** Never treat a different or unverifiable intent as equivalent solely because the key exists. Compare reconstructable immutable stored intent using a versioned canonical format. If equivalence cannot be established, return a typed `NOTIFICATION_IDEMPOTENCY_CONFLICT` without creating, modifying or restarting anything. The submitted candidate reportedly bypasses comparison for null hashes; that is an implementation gap to resolve before merge, not an approved exception. Historical keys remain reserved.

- **Stability.** The comparison uses the stored intent, so today's audience membership, template

selection and mutable defaults never affect it.

* * *

# 44\. Conflicting Idempotency Replay

A matching module/key with different material intent is `NOTIFICATION_IDEMPOTENCY_CONFLICT`. Return no new notification, do not overwrite secrets, do not restart processing and do not release historical keys. Null historical hashes require safe reconstruction; unverifiable equivalence is a conflict, not a bypass.

* * *

# 45\. `requestedByUserId`

Optional.

Represents the human user responsible for the notification request where applicable.

Examples:

```text
HR Admin invites user

Manager triggers report delivery

Super Admin schedules maintenance notification
```

For system-generated requests:

```text
requestedByUserId = null
```

The concrete notification model already contains this field.

* * *

# 46\. Do Not Trust Arbitrary Requested Actor

Where the calling module has an authenticated principal/request context, prefer deriving:

```text
requestedByUserId
```

from trusted application context rather than trusting an arbitrary DTO field.

A system/background caller may explicitly operate without a user actor.

* * *

# 47\. Initial Persistence

For an immediate request create:

```text
notifications
```

with:

```text
status = PENDING

scheduled_at = NULL

requested_at = current UTC
```

plus applicable:

```text
notification type

category snapshot

priority

expiry

template variables

requested channels

navigation target

source context

idempotency key

request actor
```

The root notification represents one concrete logical notification occurrence.

* * *

# 48\. Category Snapshot

The root notification stores:

```text
category
```

as a snapshot at creation time.

This preserves what category governed the notification occurrence even if configuration changes later.

* * *

# 49\. Audience Persistence

Persist the original audience intent into:

```text
notification_audiences
```

within the same creation transaction.

Example:

```text
Notification N100

Audience:
ROLE → BANK_HR_HEAD

Audience:
TENANT → BANK_A
```

Do not immediately replace the audience intent with only resolved users.

* * *

# 50\. Recipient Persistence Timing

For normal request acceptance:

```text
Do not require all notification_recipients
to be created before returning.
```

Recipient materialization belongs to asynchronous processing.

This is especially important for large audiences.

* * *

# 51\. Large Audience Behavior

The platform may eventually support large recipient sets.

Therefore:

```text
Request Notification
```

must not synchronously expand:

```text
ALL_USERS

TENANT

REGION

ROLE
```

into tens of thousands of recipients inside the caller's business request.

The data model explicitly treats large audience processing as asynchronous.

* * *

# 52\. Transaction Boundary

The initial request transaction should atomically create at minimum:

```text
notifications

notification_audiences
```

and establish the durable processing handoff.

Recommended conceptual boundary:

```text
Begin SQL Transaction

Validate / Resolve Notification Type

Check Idempotency

Create Notification

Create Audience Selectors

Create Durable Processing Message / Outbox Record

Commit

Return Accepted Result
```

This prevents:

```text
Notification stored
but never queued
```

or:

```text
Queue message published
but notification row rolled back
```

where the platform outbox model is available.

* * *

# 53\. Durable Processing Handoff

Do not implement:

```text
Insert Notification
        ↓
Best-effort fire-and-forget worker event
```

for durable communication.

Use the platform's approved queue/outbox reliability mechanism.

* * *

# 54\. Async Processing

After acceptance:

```text
Notification Worker
        ↓
Resolve Current Audience
        ↓
Deduplicate Users
        ↓
Resolve Current Channels
        ↓
Resolve User Preferences
        ↓
Resolve Locale
        ↓
Resolve Current Templates
        ↓
Render
        ↓
Create Deliveries
        ↓
EMAIL / PUSH / IN_APP
```

The later internal contract:

```text
3.5.9.12. Resolve Notification Delivery Context
```

will define that worker-facing boundary.

* * *

# 55\. Channel Resolution Timing

Applicable channels are resolved at:

```text
Send Time
```

using:

```text
notification_type_channels

Current mapping status

Default configuration

requested_channels_json where supplied

Current user preferences
```

This is explicitly defined in the concrete notification model.

* * *

# 56\. Template Resolution Timing

Templates are normally resolved at:

```text
Send Time
```

using:

```text
Notification Type

Channel

Recipient Locale

Fallback Locale
```

Template changes before processing therefore apply to not-yet-rendered notifications.

* * *

# 57\. Preference Resolution Timing

User preferences are resolved at:

```text
Send Time
```

so the latest user preference is honored.

This is already a locked data-model rule.

* * *

# 58\. Response / Result Contract

```typescript
interface RequestNotificationAcceptance {
  notificationId: string;
  status: 'PENDING';
  accepted: true;
  duplicate: boolean;
  requestedAt: Date;
  correlationId?: string;
}
```

Dates serialize as UTC ISO-8601; the original accepted status and requested time remain stable on replay. No `created` field and no HTTP envelope.

* * *

# 59\. Meaning of `accepted`

```text
accepted = true
```

means:

```text
The notification occurrence and its durable
processing handoff have been safely established
```

It does not mean:

```text
Recipient resolution completed

Email delivered

Push delivered

In-app delivery created
```

* * *

# 60\. Meaning of `duplicate`

Recommended:

```text
duplicate = false
```

for first creation.

For an equivalent idempotent replay:

```text
duplicate = true
```

while returning the original:

```text
notificationId
```

This is useful for internal diagnostics without treating a safe retry as an error.

* * *

# 61\. Example Result

```json
{
  "notificationId":
    "ba22ad74-d1c9-4ffc-b4f3-9e3e4e6b6764",

  "status": "PENDING",

  "accepted": true,

  "duplicate": false,

  "requestedAt":
    "2026-10-03T11:45:00.000Z",

  "correlationId":
    "a5dd5cd7-8c95-450a-a73d-6634357174cd"
}
```

This is internal application data.

It is not wrapped in the HTTP success envelope.

* * *

# 62\. Idempotent Replay Result

```json
{
  "notificationId":
    "ba22ad74-d1c9-4ffc-b4f3-9e3e4e6b6764",

  "status": "PENDING",

  "accepted": true,

  "duplicate": true,

  "requestedAt":
    "2026-10-03T11:45:00.000Z",

  "correlationId":
    "a5dd5cd7-8c95-450a-a73d-6634357174cd"
}
```

No second notification occurrence is created.

* * *

# 63\. No HTTP Envelope

Because this is an internal contract, do not return:

```json
{
  "httpStatus": 200,
  "message": "...",
  "traceId": "...",
  "data": {}
}
```

Those fields belong to the external HTTP response contract.

* * *

# 64\. Internal Failure Contract

Notifications contract failures expose a typed internal `code`. The four internal contracts have no HTTP endpoint or response envelope. The numeric column below describes reported legacy exception compatibility, not new public HTTP allocations.

| Internal code | Class / classification | Legacy internal compatibility number | Caller action |
| --- | --- | --- | --- |
| `NOTIFICATION_TYPE_INVALID`, `_TYPE_INACTIVE`, `_AUDIENCE_INVALID`, `_TEMPLATE_VARIABLES_INVALID`, `_CHANNEL_INVALID`, `_PRIORITY_INVALID`, `_EXPIRY_INVALID`, `_REQUEST_TOO_LARGE`, `_SCHEDULE_TIME_INVALID`, `_TYPE_SCHEDULING_NOT_ALLOWED` | `NotificationRequestRejectedException` (refusal) | `6004` | Fix the request; do not retry unchanged |
| `NOTIFICATION_IDEMPOTENCY_CONFLICT` | `NotificationStateConflictException` (refusal) | `6002` | Use a new key for a different request |
| `NOTIFICATION_STATE_NOT_CANCELLABLE` | `NotificationStateConflictException` (permanent lifecycle refusal after re-read) | `6002` | Do not retry the same impossible transition |
| `NOTIFICATION_CONCURRENCY_CONFLICT` (retryable storage/claim contention) | `NotificationTransientFailureError`, not a business exception | — | Re-read and retry safely; an already-cancelled row is idempotent success, and PROCESSING is a lifecycle refusal |
| `NOTIFICATION_NOT_FOUND` | `NotificationNotFoundException` (refusal) | `6001` | None |
| `NOTIFICATION_CANCELLATION_NOT_AUTHORIZED` | `NotificationCancellationNotAuthorizedException` (refusal, audited) | Proposed `6005`; not allocated publicly | None; only the owner may cancel |
| `NOTIFICATION_SCHEDULING_DISABLED`, `_CANCELLATION_DISABLED`, `_FEATURE_DISABLED` | `NotificationFeatureDisabledException` | `6003` | Hold and retry once the capability is on |
| `NOTIFICATION_DURABLE_ACCEPTANCE_FAILED`, `_SCHEDULE_PERSISTENCE_FAILED`, `_CANCELLATION_PERSISTENCE_FAILED` | `NotificationTransientFailureError` (**not** a business exception) | — | Create/schedule: retry with the same key; cancel: retry the same target command after state re-read |
| `NOTIFICATION_REQUEST_INVALID` | Refusal (extension: field lengths, attachments, source fields, key presence, `scheduledAt` on Request, unknown cancellation reason) | `6004` | Fix the request |
| `NOTIFICATION_STATE_CONFLICT` | Refusal (extension: other lifecycle conflicts, such as in-app transitions) | `6002` | Read the current state |

Added 2026-10-31 (My Page): `NOTIFICATION_EXTERNAL_RECIPIENT_NOT_ALLOWED` is a `NotificationExternalRecipientNotAllowedException` refusal with legacy compatibility number `6010` (422, "External recipient not allowed"). Fix the request; do not retry unchanged. It is an internal-contract code and is never returned by the HTTP routes 3.5.9.1-3.5.9.8.

Identity's alert relay follows this classification:

- `NotificationFeatureDisabledException` → hold for an hour;

- any other `BusinessException` → dead-letter;

- anything else → retry with backoff.

### Public error-code reconciliation

The published Update Notification Preferences [[3.5.9.8. Update Notification Preferences]] contract defines:

| Public appCode | HTTP | Meaning |
| --- | --- | --- |
| `6001` | 404 | Notification resource unavailable |
| `6002` | 409 | Notification lifecycle/state conflict |
| `6003` | 409 | Notification preference is not user-configurable |
| `6004` | 409 | Notification preference was modified by another request |

Do not reinterpret public `6003` as module-disabled or public `6004` as generic request validation. Keep the internal typed code and exception/retry compatibility separate from HTTP translation. `6005` for cancellation refusal is a proposal requiring central registry reconciliation before any HTTP use; no cancellation HTTP endpoint is introduced by this page. Repository central-error mappings need verification before merge.

### Internal failure JSON examples

Serialized diagnostic examples are not HTTP responses. The error class determines the retry path; a JSON number alone does not.

```json
{"code":"NOTIFICATION_IDEMPOTENCY_CONFLICT","message":"The key identifies a different notification intent"}
```

```json
{"code":"NOTIFICATION_CANCELLATION_NOT_AUTHORIZED","message":"The caller module cannot cancel this notification"}
```

```json
{"code":"NOTIFICATION_DURABLE_ACCEPTANCE_FAILED","message":"Notification acceptance is temporarily unavailable"}
```

The last example is a transient error, never a permanent BusinessException. Rejected cancellation auditing must be durably accepted before reporting the audited refusal; inability to durably record it fails safely as a dependency failure while the notification remains unchanged.

* * *

# 65\. Invalid Notification Type

Reject when:

```text
notificationType does not exist

or

notificationType is inactive
```

Do not persist an unknown communication type.

* * *

# 66\. Invalid Audience

Reject when:

```text
No audience supplied

Unsupported audience type supplied

Required audience value absent

ALL_USERS contains an invalid selector value
```

* * *

# 67\. Invalid Template Variables

Reject if required placeholders cannot be satisfied.

Do not defer obvious:

```text
Missing Required Template Variable
```

until provider delivery time.

* * *

# 68\. Unsupported Requested Channel

Reject when an explicitly requested channel is not supported/configured for the notification type.

Example:

```text
LOGIN_OTP

requestedChannels = [WHATSAPP]

but no active type/channel mapping exists
```

Result:

```text
NOTIFICATION_CHANNEL_INVALID
```

* * *

# 69\. Invalid Priority

Reject:

```text
Unsupported priority value

or

priority override disallowed by policy
```

* * *

# 70\. Invalid Expiry

Reject:

```text
expiresAt <= current UTC
```

for an immediate request.

* * *

# 71\. Request Size

| Setting | Default | Meaning |
| --- | --- | --- |
| `NOTIFICATION_REQUEST_MAX_AUDIENCES` | 500 | Audience selectors per command, before recipient expansion. The resolved-recipient cap (`NOTIFICATION_MAX_RECIPIENTS_PER_NOTIFICATION`, 45,000) is separate and unchanged |
| `NOTIFICATION_REQUEST_MAX_TEMPLATE_VARIABLES_BYTES` | 16384 | Global template variables, recipient-specific non-secret variables and secret variables together, UTF-8 JSON |
| `NOTIFICATION_REQUEST_MAX_NAVIGATION_BYTES` | 2048 | The navigation target, UTF-8 JSON |
| `NOTIFICATION_REQUEST_MAX_REQUESTED_CHANNELS` | 5 | Distinct requested channels; each still subject to channel policy |
| `NOTIFICATION_REQUEST_MAX_TOTAL_BYTES` | 65536 | The whole command, including attachment references and secrets; attachment binaries follow their own limits |

Exceeding any limit returns `NOTIFICATION_REQUEST_TOO_LARGE`, checked before anything else.

* * *

# 72\. Idempotency Conflict

Example:

First request:

```text
sourceModule = REPORTING

idempotencyKey = REPORT:R100:READY

notificationType = REPORT_READY

audience = USER:U100
```

Later request:

```text
same sourceModule

same idempotencyKey

notificationType = SECURITY_ALERT
```

This is not an idempotent retry.

Reject it as:

```text
NOTIFICATION_IDEMPOTENCY_CONFLICT
```

Do not mutate the existing notification.

* * *

# 73\. Durable Acceptance Failure

Database, storage contention and durable handoff failures are transient non-business failures. Create retries use the same idempotency key. Business refusals remain permanent; module-disabled remains the special Identity relay hold-for-one-hour case, bounded by expiry. Preserve Identity relay hold/permanent/retry acceptance tests.

* * *

# 74\. Downstream Provider Failure

Provider failures occurring after durable acceptance do not synchronously fail this internal request.

Example:

```text
Request Notification
    → accepted

Later:
ACS unavailable
```

The original caller is not retroactively failed.

Notifications handles:

```text
Retry

Delivery Status

Operational Alerting

Final Failure State
```

* * *

# 75\. Audit Requirement

Creation of significant notifications may be auditable according to Notification Audit policy.

Potential event:

```text
NOTIFICATION_CREATED
```

or the finalized Notification Audit event constant.

However, do not place:

```text
Sensitive Template Variables

OTP

Reset URL

Invitation Token
```

inside Audit event payload.

Audit should contain safe context such as:

```text
notificationId

notificationType

sourceModule

sourceEventType

resourceType

resourceId

requestedByUserId

priority

audience type summary

requested channel summary

correlationId

result
```

* * *

# 76\. Operational Logging

May include:

```text
notificationId

notificationType

sourceModule

sourceEventType

resourceType

resourceId

audience selector count

requested channels

priority

idempotencyKey hash / safe representation

correlationId

acceptance result
```

Do not log:

```text
OTP

Reset token

Invitation token

Full sensitive template variables

Provider credentials
```

* * *

# 77\. Sensitive Idempotency Keys

If an idempotency key itself could embed PII or sensitive identifiers, source modules should use a safe stable representation.

Preferred:

```text
RESOURCE_TYPE:RESOURCE_ID:EVENT
```

where the resource identifier is already an approved internal identifier.

Do not place:

```text
Email Address

Phone Number

Secret Token
```

inside idempotency keys.

* * *

# 78\. Data Store

Initial persistence uses:

```text
SQL
```

Entities:

```text
notifications

notification_audiences
```

Later async processing creates:

```text
notification_recipients

notification_deliveries

notification_delivery_attempts
```

as applicable.

* * *

# 79\. Entities Not Created Synchronously

This contract does not require synchronous creation of:

```text
notification_recipients

notification_deliveries

notification_delivery_attempts
```

before returning acceptance.

Those belong to downstream processing.

* * *

# 80\. Attachment Scope

Attachment delivery is Phase 2.

Therefore the current Request Notification contract should not expose attachment payloads as a required Phase-1 capability.

When attachments are activated, use:

```text
Approved attachment metadata / Blob references
```

rather than binary payloads.

* * *

# 81\. Configuration Used

Relevant Notification configuration may include:

```text
NOTIFICATION_ENABLED

NOTIFICATION_PROCESSING_ENABLED

Default Priority Policy

Request / Payload Size Limits

Audience Limits

Idempotency Policy

Queue / Worker Configuration

Template Variable Limits

Channel Policy

Audit Creation Policy
```

Use the finalized Notifications config documents as the implementation source of truth.

Do not hard-code such policy in calling modules.

* * *

# 82\. Constants Used

Conceptually:

```text
NOTIFICATION_STATUS.PENDING

NOTIFICATION_PRIORITY

NOTIFICATION_AUDIENCE_TYPE

NOTIFICATION_CHANNEL

NOTIFICATION_CATEGORY
```

and module-specific:

```text
notificationType
```

configuration.

* * *

# 83\. Utilities / Services Used

Conceptually:

```text
NotificationRequestService

NotificationTypeRepository

NotificationRepository

NotificationAudienceRepository

NotificationRequestValidator

NotificationTemplateVariableValidator

NotificationIdempotencyService

NotificationQueuePublisher / Outbox Service

AuthenticatedPrincipal

RequestContext

getUtcNow()

getRequestCorrelationId()

safeJsonSerialize()
```

Provider adapters are not used synchronously.

* * *

# 84\. Concurrency

Concurrent equivalent requests may race.

Example:

```text
Request A
sourceModule + idempotencyKey = X

Request B
sourceModule + idempotencyKey = X
```

The database uniqueness rule:

```text
source_module
+
idempotency_key
```

must prevent duplicate notification creation.

The application should catch the concurrency outcome and resolve the existing notification when the payload is equivalent.

* * *

# 85\. Do Not Use Check-Then-Insert Alone

Avoid relying only on:

```text
SELECT existing
        ↓
none found
        ↓
INSERT
```

because two concurrent callers can both pass the initial check.

The database unique constraint/index must remain the final guard.

The data model explicitly recommends the source/idempotency unique index.

* * *

# 86\. Transactional Integrity

The creation flow must avoid partial state such as:

```text
notifications row exists

but

no notification_audiences rows exist
```

for a request that requires an audience.

Persist root and audiences atomically.

* * *

# 87\. Caller Retry Guidance

Callers should retry:

```text
Transient durable-acceptance failures
```

using the exact same:

```text
sourceModule

idempotencyKey

business intent
```

This allows safe replay.

Do not generate a new idempotency key on every retry.

* * *

# 88\. Security Considerations

The contract must:

```text
Accept only trusted internal callers

Validate notification type

Validate audience intent

Validate requested channels

Validate template variables

Validate priority override

Validate expiry

Use source-scoped idempotency

Prevent duplicate communication

Protect sensitive runtime values

Avoid synchronous large-audience expansion

Preserve structured source correlation

Use durable processing handoff

Never expose provider implementation details
```

* * *

# 89\. Testing Requirements

At minimum test:

```text
Valid immediate request accepted

Unknown notification type rejected

Inactive notification type rejected

Missing audience rejected

Invalid audience selector rejected

Required template variable missing

Unknown requested channel rejected

Valid explicit requested channels persisted

No requested channels stored as NULL

Default priority applied

Permitted priority override applied

Disallowed priority override rejected

Expired request rejected

Stable idempotency replay returns same notification

Conflicting idempotency replay rejected

Concurrent duplicate requests create one notification

Audience rows created atomically

Durable processing handoff failure causes contract failure

Large dynamic audience is not synchronously expanded

Sensitive template values are not logged
```

* * *

# 90\. No Swagger / OpenAPI

This contract is:

```text
INTERNAL

In-Process
```

Therefore it does not require:

```text
Swagger

Public HTTP route

Frontend appCode
```

It should instead be documented through:

```text
TypeScript interfaces

Developer documentation

Unit tests

Integration tests

Architecture contracts
```

* * *

# 91\. Contract Summary

```text
Contract:
Request Notification

Number:
3.5.9.9

Interface:
Internal Application Contract

Exposure:
INTERNAL

HTTP Endpoint:
None

Purpose:
Request immediate notification

Caller Supplies:
notificationType
audiences
templateVariables
requestedChannels
priority
expiresAt
navigationTarget
sourceModule
sourceEventType
resourceType
resourceId
idempotencyKey

Immediate:
scheduled_at = NULL

Initial Status:
PENDING

Audience Resolution:
Send Time

Recipient Deduplication:
Notifications-owned

Channel Resolution:
Send Time

Template Resolution:
Send Time

Preference Resolution:
Send Time

Requested Channels:
Persisted as requested_channels_json

Idempotency:
source_module + idempotency_key

Equivalent Retry:
Return existing notification

Conflicting Replay:
Internal idempotency conflict

Synchronous Provider Call:
No

Synchronous Recipient Fan-Out:
No

Durable Processing Handoff:
Required

Persistence:
notifications
notification_audiences

Later Async Persistence:
notification_recipients
notification_deliveries
notification_delivery_attempts

Frontend appCode:
Not Applicable

Swagger:
Not Applicable
```

* * *

# 92\. Final Principle

Request Notification follows:

```text
Business Module
        ↓
Communication Intent
        ↓
Notification Type
        +
Audience Intent
        +
Template Variables
        +
Source Context
        +
Idempotency
        ↓
Validate
        ↓
Persist Logical Notification
        ↓
Persist Audience Selectors
        ↓
Durable Async Handoff
        ↓
Return Accepted
        ↓
Resolve At Send Time:
Audience
Recipients
Channels
Preferences
Locale
Templates
        ↓
Deliver
```

The central boundary is:

```text
Calling Module owns WHY communication is needed.

Notifications owns HOW communication is resolved,
rendered, delivered, retried, and tracked.
```

## Change note (2026-11-01, My Page)

Section 15A now specifies the built EXTERNAL\_EMAIL audience (flag allows\_external\_recipients, EMAIL-only rule, refusal 6010 for misuse, nullable recipient user id with external\_email); the earlier "design, not yet built" amendment is folded into it. The audience type is also added to the TypeScript shape in section 15 and the internal code table of section 64.

## Change note (2026-11-01, My Page C26)

Amends section 15A. An EXTERNAL\_EMAIL audience is still requested with audienceType EXTERNAL\_EMAIL and audienceValue (the address; trimmed, lower-cased, at most 320 characters, a valid address, otherwise 6004), and the 6010 rules (type flagged allows\_external\_recipients, EMAIL the only channel, no explicitEmailAddress, no audienceScope) are unchanged. What changes is storage: the normalised address is kept in the audience row's dedicated column notification\_audiences.external\_email (3.6.9.5), not in filter\_json, which is NULL for that type (PO decision 2026-11-01; migration 20261101100000\_notification\_audience\_external\_email). The request and response contracts do not change. The address is personal data and appears in no log line, audit payload or error message. Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified.
