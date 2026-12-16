---
pageId: "86048769"
title: "3.6.9.8. Notification Delivery Attempts"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-09-24T09:24:15.410Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/86048769/3.6.9.8.+Notification+Delivery+Attempts"
parentId: "84279297"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.9. Notification"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.9.8. Notification Delivery Attempts

|  |
| --- |

# Entity: `notification_delivery_attempts`

# 1\. Entity Name

`notification_delivery_attempts`

* * *

# 2\. Purpose

The `notification_delivery_attempts` entity stores each concrete attempt made to deliver a notification through a provider or destination endpoint.

It answers:

```text
WHAT actual delivery attempt was made?

WHICH provider or device endpoint was targeted?

WHAT happened?

WAS the failure retryable?

WHEN should another attempt occur?
```

This entity sits below:

```
notification_deliveries
```

and provides detailed operational history for retries and provider/device execution.

Conceptually:

```
notification_recipients
        ↓
notification_deliveries
        ↓
notification_delivery_attempts
```

Example:

```
Recipient U100
        ↓
PUSH Delivery
        ↓
Attempt 1 → Device A / FCM Token A
Attempt 2 → Device B / FCM Token B
Attempt 3 → Device C / FCM Token C
```

For EMAIL:

```
Recipient U100
        ↓
EMAIL Delivery
        ↓
Attempt 1 → Azure ACS
        ↓
Temporary Failure

Attempt 2 → Azure ACS
        ↓
Success
```

The parent:

```
notification_deliveries
```

stores the aggregated channel-level result.

This entity stores:

```
Individual attempt history
```

* * *

# 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `notification_delivery_attempt_id` | `UNIQUEIDENTIFIER` | — | Yes | No | No | Yes | No | `NEWSEQUENTIALID()` | Internal identifier for the delivery attempt |
| `notification_delivery_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes | No | No | — | References `notification_deliveries.notification_delivery_id` |
| `attempt_number` | `INT` | — | No | No | No | No | No | — | Sequential attempt number within the delivery/endpoint retry lifecycle |
| `provider` | `NVARCHAR` | 50 | No | No | No | No | Yes | `NULL` | Provider used for the attempt |
| `destination_type` | `NVARCHAR` | 30 | No | No | No | No | No | — | Type of concrete destination endpoint |
| `destination_snapshot` | `NVARCHAR` | 500 | No | No | No | No | Yes | `NULL` | Destination actually targeted for this attempt |
| `device_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Identity device reference for device-specific PUSH attempts |
| `push_token_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Identity push-token record used for a PUSH attempt |
| `provider_message_id` | `NVARCHAR` | 255 | No | No | No | No | Yes | `NULL` | Provider-assigned message/request identifier |
| `status` | `NVARCHAR` | 30 | No | No | No | No | No | `PENDING` | Attempt lifecycle result |
| `is_retryable` | `BIT` | — | No | No | No | No | No | `0` | Indicates whether the failed attempt may be retried |
| `provider_error_code` | `NVARCHAR` | 100 | No | No | No | No | Yes | `NULL` | Sanitized provider-specific error code |
| `provider_error_message` | `NVARCHAR` | 1000 | No | No | No | No | Yes | `NULL` | Sanitized provider error description |
| `normalized_failure_code` | `NVARCHAR` | 100 | No | No | No | No | Yes | `NULL` | Notification-domain normalized failure reason |
| `response_metadata_json` | `NVARCHAR(MAX)` | — | No | No | No | No | Yes | `NULL` | Sanitized provider response metadata required for operations/troubleshooting |
| `attempted_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC timestamp when the provider/endpoint attempt started |
| `completed_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp when the attempt completed |
| `duration_ms` | `INT` | — | No | No | No | No | Yes | `NULL` | Provider call / endpoint processing duration in milliseconds |
| `created_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC record creation timestamp |

`*` `device_id` and `push_token_id` logically reference Identity-owned records.

Notifications must not directly own or mutate those Identity entities.

* * *

# 4\. Example Records

| Delivery | Attempt | Channel | Provider | Destination | Status | Retryable | Failure |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `D100` | 1 | `EMAIL` | `AZURE_ACS` | `user@example.com` | `FAILED` | 1 | `PROVIDER_TEMPORARY_FAILURE` |
| `D100` | 2 | `EMAIL` | `AZURE_ACS` | `user@example.com` | `SUCCESS` | 0 | — |
| `D200` | 1 | `PUSH` | `FCM` | `push_token_id=T100` | `SUCCESS` | 0 | — |
| `D200` | 1 | `PUSH` | `FCM` | `push_token_id=T101` | `FAILED` | 0 | `INVALID_PUSH_TOKEN` |
| `D200` | 1 | `PUSH` | `FCM` | `push_token_id=T102` | `SUCCESS` | 0 | — |
| `D300` | 1 | `EMAIL` | `AZURE_ACS` | `bad@example.com` | `FAILED` | 0 | `INVALID_DESTINATION` |

* * *

# 5\. Attempt Granularity

The granularity depends on the delivery channel.

For EMAIL:

```
One delivery
    ↓
One destination
    ↓
One or more sequential attempts
```

Example:

```
EMAIL Delivery D100

Attempt 1
    → temporary provider failure

Attempt 2
    → success
```

For PUSH:

```
One delivery
    ↓
Multiple active device endpoints
    ↓
One or more attempts per device endpoint
```

Example:

```
PUSH Delivery D200

Device A
    Attempt 1 → success

Device B
    Attempt 1 → invalid token

Device C
    Attempt 1 → timeout
    Attempt 2 → success
```

This entity therefore supports:

```
Multiple attempts per delivery
+
Multiple destination endpoints per delivery
```

* * *

# 6\. Allowed Destination Type Values

Initial values may include:

```
EMAIL_ADDRESS

PUSH_TOKEN

INTERNAL
```

Future values may include:

```
PHONE_NUMBER

WHATSAPP_NUMBER
```

Examples:

```
EMAIL
    → EMAIL_ADDRESS

PUSH
    → PUSH_TOKEN

IN_APP
    → INTERNAL

SMS
    → PHONE_NUMBER

WHATSAPP
    → WHATSAPP_NUMBER
```

The values should be defined in Notification module code constants.

* * *

# 7\. EMAIL Attempt Model

For EMAIL:

```
notification_delivery
        ↓
destination_snapshot = user@example.com
        ↓
Azure ACS
        ↓
notification_delivery_attempt
```

Attempt example:

```
provider = AZURE_ACS

destination_type = EMAIL_ADDRESS

destination_snapshot = user@example.com

attempt_number = 1

status = SUCCESS
```

If ACS returns a temporary failure:

```
status = FAILED

is_retryable = true
```

The parent delivery may become:

```
RETRY_PENDING
```

* * *

# 8\. PUSH Attempt Model

For PUSH, each active Identity push registration is treated as a separate endpoint.

Example:

```
Recipient U100
        ↓
PUSH Delivery D200
        ↓
Identity returns:

Device A
push_token_id = T100

Device B
push_token_id = T101

Device C
push_token_id = T102
```

Attempts:

```
D200 + T100
    → SUCCESS

D200 + T101
    → FAILED / INVALID_PUSH_TOKEN

D200 + T102
    → SUCCESS
```

The delivery aggregates these endpoint outcomes.

* * *

# 9\. PUSH Token Reference

For PUSH attempts, store:

```
push_token_id
```

rather than relying only on the raw FCM token.

This preserves a logical relationship to:

```
Identity.device_push_tokens
```

without duplicating Identity ownership.

The raw FCM token should not be persisted again unless absolutely required for provider execution/audit and approved by security design.

Preferred:

```
Notifications:
push_token_id

Identity:
actual FCM token
```

* * *

# 10\. Device Reference

`device_id` may also be stored for PUSH attempts.

Conceptually:

```
push_token_id
        ↓
belongs to
        ↓
device_id
```

This helps operational troubleshooting such as:

```
Which user device failed to receive PUSH?
```

but Notifications still does not own device lifecycle.

* * *

# 11\. Attempt Number

`attempt_number` represents sequential retries for a given delivery destination.

Example EMAIL:

```
Attempt 1
Attempt 2
Attempt 3
```

For PUSH:

```
Device A
    Attempt 1

Device B
    Attempt 1
    Attempt 2
```

The attempt number should be interpreted together with:

```
notification_delivery_id

destination endpoint
```

rather than assuming attempt numbers are globally sequential across every device in a multi-device PUSH delivery.

* * *

# 12\. Retryable Failure

`is_retryable = 1` indicates that the attempt failed for a condition expected to potentially succeed later.

Examples:

```
Provider timeout

Temporary network failure

Provider unavailable

Provider throttling

Transient upstream failure
```

Conceptually:

```
Attempt FAILED
        ↓
is_retryable = true
        ↓
Parent Delivery
        ↓
RETRY_PENDING
```

provided:

```
attempt_count < max_attempts
```

and the parent notification has not:

```
Expired

Been cancelled
```

* * *

# 13\. Non-Retryable Failure

Examples:

```
Invalid destination

Malformed destination

Invalid/unregistered PUSH token

Unsupported provider response

Permanent provider rejection

Invalid channel configuration
```

Conceptually:

```
Attempt FAILED
        ↓
is_retryable = false
        ↓
No retry for this endpoint
```

For multi-device PUSH, another device endpoint may still succeed.

* * *

# 14\. Allowed Attempt Status Values

Initial values:

```
PENDING

PROCESSING

SUCCESS

FAILED
```

## `PENDING`

The attempt record exists but provider/device processing has not started.

* * *

## `PROCESSING`

Provider invocation is currently in progress.

* * *

## `SUCCESS`

The provider/endpoint attempt reached the successful condition for that attempt.

* * *

## `FAILED`

The provider/endpoint attempt failed.

Use:

```
is_retryable
```

to determine whether another attempt may follow.

* * *

# 15\. Provider Error Code

`provider_error_code` stores the provider's sanitized error identifier.

Examples:

```
Azure ACS error code

FCM UNREGISTERED

FCM INVALID_ARGUMENT
```

This is useful for:

```
Troubleshooting

Provider analytics

Failure normalization
```

but application business logic should not rely directly on provider-specific codes.

* * *

# 16\. Normalized Failure Code

Provider-specific failures should be translated into Notification-domain failure codes.

Examples:

```
PROVIDER_TIMEOUT

PROVIDER_UNAVAILABLE

PROVIDER_RATE_LIMITED

INVALID_DESTINATION

INVALID_PUSH_TOKEN

DESTINATION_UNAVAILABLE

PROVIDER_REJECTED

INTERNAL_DELIVERY_ERROR
```

Conceptually:

```
FCM:
UNREGISTERED
        ↓
Normalized:
INVALID_PUSH_TOKEN
```

or:

```
Azure ACS:
TemporaryServiceFailure
        ↓
Normalized:
PROVIDER_UNAVAILABLE
```

This keeps delivery policy independent of provider implementation.

* * *

# 17\. Provider Error Message

`provider_error_message` stores a sanitized provider error description.

Do not store:

```
Secrets

Access tokens

Connection strings

Raw authorization headers

Raw FCM tokens

Sensitive provider payloads
```

Provider exceptions must be sanitized before persistence.

* * *

# 18\. Provider Response Metadata

`response_metadata_json` may store limited provider response information needed for:

```
Operations

Debugging

Reconciliation

Provider-support cases
```

Example:

```json
{
  "providerStatus": "Accepted",
  "requestId": "abc-123"
}
```

It must not become:

```
A raw dump of the entire provider response
```

without data-classification and retention review.

* * *

# 19\. Provider Message ID

Where available:

```
provider_message_id
```

preserves the provider's identifier for the individual endpoint attempt.

This is particularly important for PUSH.

Example:

```
Device A
    FCM Message ID = M100

Device B
    FCM Message ID = M101
```

Both belong to:

```
same notification_delivery
```

but different:

```
notification_delivery_attempts
```

* * *

# 20\. Retry Flow

Example:

```
EMAIL Delivery
max_attempts = 3
```

Attempt 1:

```
Provider timeout

FAILED
retryable = true
```

Parent:

```
RETRY_PENDING
```

Attempt 2:

```
Provider unavailable

FAILED
retryable = true
```

Parent:

```
RETRY_PENDING
```

Attempt 3:

```
SUCCESS
```

Parent:

```
DELIVERED
```

The attempt entity preserves all three events.

* * *

# 21\. Retry Exhaustion

Example:

```
max_attempts = 3
```

Attempts:

```
1 → FAILED / retryable

2 → FAILED / retryable

3 → FAILED / retryable
```

After attempt 3:

```
No retry remains
```

Parent delivery transitions to:

```
FAILED
```

with a normalized failure such as:

```
MAX_ATTEMPTS_EXCEEDED
```

The individual attempt records remain unchanged.

* * *

# 22\. Retry Scheduling

The attempt itself records what happened.

The parent:

```
notification_deliveries.next_retry_at
```

controls when a retry becomes eligible.

Conceptually:

```
Attempt fails
        ↓
Retry policy evaluates
        ↓
Compute retry delay
        ↓
Update delivery.next_retry_at
        ↓
RETRY_PENDING
```

A new attempt row is created when the retry actually occurs.

* * *

# 23\. Backoff Policy

Retry delay should be configurable.

Potential policy:

```
Attempt 1 failure
    → retry after X

Attempt 2 failure
    → retry after longer delay

Attempt 3
    → final attempt
```

The exact values belong to Notification configuration.

They should not be hard-coded in the entity.

* * *

# 24\. Parent Expiry Before Retry

Before creating another attempt:

```
Check notifications.expires_at
```

If:

```
current UTC >= expires_at
```

then:

```
Do not create another attempt
```

Parent delivery may transition:

```
RETRY_PENDING
        ↓
EXPIRED
```

Attempt history remains available.

* * *

# 25\. Parent Cancellation Before Retry

Before another attempt:

```
Check notifications.status
```

If parent notification:

```
CANCELLED
```

then:

```
Do not call provider
```

The delivery should transition appropriately to:

```
CANCELLED
```

No additional attempt row should be created.

* * *

# 26\. PUSH Multi-Device Retry

Retry behavior should be endpoint-specific.

Example:

```
Device A
    Attempt 1 → SUCCESS

Device B
    Attempt 1 → TIMEOUT

Device C
    Attempt 1 → INVALID_TOKEN
```

Retry:

```
Device A
    → no retry

Device B
    → retry eligible

Device C
    → no retry
```

Then:

```
Device B
    Attempt 2 → SUCCESS
```

Final PUSH result:

```
At least one active endpoint succeeded
```

may result in:

```
DELIVERED
```

according to centralized PUSH aggregation policy.

* * *

# 27\. Invalid PUSH Token Handling

If FCM returns:

```
UNREGISTERED

INVALID_TOKEN
```

the attempt becomes:

```
FAILED

is_retryable = false

normalized_failure_code = INVALID_PUSH_TOKEN
```

Notifications should then invoke the Identity contract to report the invalid push registration.

Conceptually:

```
FCM
    ↓
Invalid Token
    ↓
Notification Delivery Attempt
    ↓
Identity Port
    ↓
Identity updates device_push_tokens lifecycle
```

Notifications must not directly update Identity tables.

* * *

# 28\. IN\_APP Attempts

IN\_APP does not require an external provider.

Two options are technically possible:

```
No delivery_attempt record
```

or:

```
One INTERNAL attempt record
```

For consistency and operational traceability, the recommended model is:

```
One INTERNAL attempt
```

when an in-app delivery is materialized.

Example:

```
provider = NULL

destination_type = INTERNAL

status = SUCCESS
```

This keeps delivery processing uniform without pretending an external provider exists.

* * *

# 29\. Duration Tracking

`duration_ms` may be recorded for:

```
Provider call duration

Internal in-app materialization duration
```

Useful for:

```
Provider performance monitoring

Operational troubleshooting

SLA analysis
```

It is not required for business correctness.

* * *

# 30\. Attempt Retention

Detailed delivery-attempt history should be retained for:

```
30 days
```

according to the agreed operational retention policy.

After the retention period:

```
notification_delivery_attempts
```

may be removed/anonymized by a background cleanup process according to platform retention requirements.

The parent:

```
notification_deliveries
```

retains summarized delivery outcome longer according to its own retention policy.

* * *

# 31\. Why Attempts Have Shorter Retention

Attempt history may become large.

Example:

```
45,000 recipients

× 3 channels

× retries

× multiple PUSH devices
```

could create a significant number of attempt rows.

Therefore:

```
Detailed Attempt History
    → 30 days
```

while:

```
Delivery Summary
    → longer operational retention

In-App Delivery
    → separate longer retention
```

keeps storage manageable.

* * *

# 32\. High-Volume Broadcast Example

Example:

```
45,000 recipients

PUSH enabled

Average:
2 active devices/user
```

Potential first-attempt count:

```
90,000 PUSH attempts
```

plus:

```
EMAIL attempts

IN_APP attempts

Retries
```

The entity must therefore support:

```
High-volume inserts

Batch processing

Efficient status queries

Retention cleanup
```

* * *

# 33\. Attempt Creation Idempotency

Provider calls and attempt persistence require careful ordering.

Avoid:

```
Call provider successfully
        ↓
Worker crashes before saving attempt
        ↓
Retry
        ↓
Duplicate provider message
```

The implementation should use an idempotent delivery/provider strategy where available and persist sufficient execution state to minimize duplicate sends.

The exact transaction/provider pattern belongs to Notification service design rather than this table alone.

* * *

# 34\. Duplicate Provider Submission

Some provider calls cannot participate in a database transaction.

Therefore at-least-once worker processing may create duplicate-delivery risk.

The design should use:

```
Notification idempotency

Delivery uniqueness

Attempt state

Provider idempotency where supported
```

to reduce duplicates.

Do not assume that a SQL transaction can atomically include an external provider request.

* * *

# 35\. Constraints

## Parent Delivery Required

Every attempt must reference:

```
notification_deliveries.notification_delivery_id
```

* * *

## Attempt Number Required

Require:

```
attempt_number >= 1
```

* * *

## Controlled Attempt Status

`status` must use a supported Notification delivery-attempt status.

Initial values:

```
PENDING

PROCESSING

SUCCESS

FAILED
```

* * *

## Failure Consistency

When:

```
status = FAILED
```

the record should normally contain:

```
normalized_failure_code
```

and:

```
is_retryable
```

must explicitly indicate retry eligibility.

* * *

## Success Consistency

When:

```
status = SUCCESS
```

then:

```
is_retryable = false
```

and failure fields should normally be:

```
NULL
```

* * *

## Completion Timestamp

Terminal statuses:

```
SUCCESS

FAILED
```

should populate:

```
completed_at
```

* * *

## PUSH Endpoint Reference

For:

```
destination_type = PUSH_TOKEN
```

require:

```
push_token_id IS NOT NULL
```

where push-token resolution is Identity-backed.

* * *

## EMAIL Destination

For:

```
destination_type = EMAIL_ADDRESS
```

require:

```
destination_snapshot IS NOT NULL
```

* * *

# 36\. Attempt Uniqueness

A strict:

```
delivery_id + attempt_number
```

unique constraint is insufficient for multi-device PUSH because several device endpoints may each have:

```
attempt_number = 1
```

Therefore uniqueness should include the endpoint identity.

Conceptually:

```
notification_delivery_id
+
destination identity
+
attempt_number
```

For PUSH:

```
delivery_id
+
push_token_id
+
attempt_number
```

For single-destination channels such as EMAIL:

```
delivery_id
+
destination_snapshot
+
attempt_number
```

The exact SQL uniqueness implementation may need filtered indexes because different channels use different destination fields.

* * *

# 37\. Recommended Indexes

## Delivery / Attempt Lookup

```
CREATE INDEX IX_notification_delivery_attempts_delivery
ON notification_delivery_attempts(
    notification_delivery_id,
    attempted_at
);
```

Purpose:

```
Load chronological attempt history for a delivery
```

* * *

## Delivery / Status Lookup

```
CREATE INDEX IX_notification_delivery_attempts_delivery_status
ON notification_delivery_attempts(
    notification_delivery_id,
    status
);
```

Useful for:

```
Delivery aggregation

Operational recovery
```

* * *

## PUSH Token Lookup

```
CREATE INDEX IX_notification_delivery_attempts_push_token
ON notification_delivery_attempts(
    push_token_id,
    attempted_at
)
WHERE push_token_id IS NOT NULL;
```

Useful for:

```
Investigating repeated invalid-token failures

Push-registration operational troubleshooting
```

* * *

## Provider Failure Lookup

```
CREATE INDEX IX_notification_delivery_attempts_provider_failure
ON notification_delivery_attempts(
    provider,
    normalized_failure_code,
    attempted_at
);
```

Useful for:

```
Provider health analysis

Failure reporting

Operational troubleshooting
```

* * *

## Retention Cleanup Index

```
CREATE INDEX IX_notification_delivery_attempts_created_at
ON notification_delivery_attempts(
    created_at
);
```

Purpose:

```
Efficient 30-day retention cleanup
```

* * *

# 38\. Relationships

Parent relationship:

```
notification_deliveries
        │
        │ 1:N
        ▼
notification_delivery_attempts
```

For PUSH:

```
notification_delivery_attempts
        ↓
Identity device/push-token reference
```

Overall:

```
notifications
        ↓
notification_recipients
        ↓
notification_deliveries
        ↓
notification_delivery_attempts
```

* * *

# 39\. EMAIL Example

Delivery:

```
D100
Channel = EMAIL
Destination = user@example.com
```

Attempt 1:

```
provider = AZURE_ACS

attempt_number = 1

status = FAILED

is_retryable = true

normalized_failure_code = PROVIDER_TIMEOUT
```

Retry:

```
Attempt 2

status = SUCCESS

provider_message_id = ACS-MSG-200
```

Parent delivery:

```
DELIVERED
```

Attempt history preserves both events.

* * *

# 40\. PUSH Example

Delivery:

```
D200
Channel = PUSH
Recipient = U100
```

Identity resolves:

```
T100 → Device A

T101 → Device B

T102 → Device C
```

Attempts:

```
T100
Attempt 1
SUCCESS

T101
Attempt 1
FAILED
INVALID_PUSH_TOKEN

T102
Attempt 1
FAILED
PROVIDER_TIMEOUT
retryable = true
```

Retry:

```
T102
Attempt 2
SUCCESS
```

Final PUSH delivery may be:

```
DELIVERED
```

while the invalid-token failure remains operationally visible.

* * *

# 41\. Future SMS Example

The same model supports:

```
channel = SMS
```

Attempt:

```
destination_type = PHONE_NUMBER

destination_snapshot = +91XXXXXXXXXX

provider = <configured SMS provider>

provider_message_id = ...
```

No schema change is required.

* * *

# 42\. Future WhatsApp Example

Likewise:

```
channel = WHATSAPP
```

uses:

```
destination_type = WHATSAPP_NUMBER
```

with provider-specific attempts stored in the same entity.

* * *

# 43\. Parent Delivery Aggregation

Attempts determine:

```
notification_deliveries.status
```

but attempt workers should not contain scattered aggregation logic.

Use centralized delivery policy.

Example EMAIL:

```
Attempt 1 FAILED / retryable

Attempt 2 SUCCESS
        ↓
Delivery = DELIVERED
```

Example PUSH:

```
Device A SUCCESS

Device B INVALID_TOKEN

Device C SUCCESS
        ↓
Delivery = DELIVERED
```

according to PUSH aggregation policy.

* * *

# 44\. Audit Requirements

Individual provider attempts are primarily:

```
Operational history
```

and do not normally require immutable Audit events.

Audit should be reserved for significant security/compliance events such as:

```
Critical mandatory notification permanently failed

Security notification could not be delivered

Suspicious repeated provider failure
```

where required.

This prevents a large broadcast from generating excessive immutable Audit volume.

* * *

# 45\. Security / Data Classification

This entity may contain:

```
Email destination snapshot

Device references

Push-token reference

Provider identifiers

Provider errors

Operational metadata
```

It may therefore contain:

```
PII

Operationally sensitive information
```

Never store:

```
Provider credentials

Connection strings

OAuth access tokens

Private keys

Passwords

Raw authorization headers
```

in:

```
provider_error_message

response_metadata_json
```

or any other field.

* * *

# 46\. Developer Guidelines

## 46.1 One Row Per Concrete Attempt

Every actual provider/device execution should create its own attempt record.

* * *

## 46.2 Do Not Overwrite Failed Attempts

Retry creates:

```
a new attempt row
```

Do not mutate:

```
Attempt 1 FAILED
```

into:

```
Attempt 1 SUCCESS
```

when retry succeeds.

Historical attempts are immutable operational events except for completing an in-progress attempt record.

* * *

## 46.3 Keep Provider Codes Separate From Domain Codes

Store:

```
provider_error_code
```

and:

```
normalized_failure_code
```

separately.

Business logic uses the normalized code.

* * *

## 46.4 Retry Only Retryable Failures

Do not retry:

```
INVALID_PUSH_TOKEN

INVALID_EMAIL_ADDRESS

Other permanent failures
```

* * *

## 46.5 Check Parent State Before Retry

Before creating a retry attempt, validate:

```
Notification not cancelled

Notification not expired

Delivery still eligible

Retry limit not exceeded
```

* * *

## 46.6 Do Not Update Identity Tables Directly

Invalid PUSH registrations must be reported through an Identity contract.

* * *

## 46.7 Keep Provider Metadata Sanitized

Do not dump raw provider request/response objects into SQL.

Persist only information required for:

```
Operations

Troubleshooting

Reconciliation
```

* * *

## 46.8 Preserve Provider Message IDs

Where available, provider message IDs should be retained to support provider-side investigation.

* * *

## 46.9 Make High-Volume Inserts Efficient

Bulk/batched notification processing should avoid individual chatty database operations where safe batching is possible.

* * *

## 46.10 Follow 30-Day Retention

Detailed attempts should be cleaned according to the agreed:

```
30-day operational retention
```

unless legal/compliance policy later requires otherwise.

* * *

## 46.11 Do Not Hard-Code Retry Timings

Retry count, backoff, and timing belong to Notification configuration.

* * *

## 46.12 Do Not Treat Provider Acceptance as User Read

For EMAIL/PUSH:

```
SUCCESS
```

means provider/endpoint success according to channel semantics.

It does not mean:

```
Human user opened/read the content
```

IN\_APP read state is handled separately in `notification_deliveries`.

* * *

# 47\. Entity Summary

```
Entity:
notification_delivery_attempts

Purpose:
Stores each concrete provider/device delivery attempt and retry

Store:
SQL

Ownership:
Notifications Module

Parent:
notification_deliveries

Granularity:
One concrete destination/provider attempt

Supports EMAIL:
Yes

Supports Multi-Device PUSH:
Yes

Supports IN_APP:
Yes

Supports Future SMS:
Yes

Supports Future WhatsApp:
Yes

Stores Provider Message ID:
Yes

Stores Provider Failure:
Yes

Stores Normalized Failure:
Yes

Supports Retry Classification:
Yes

Supports Device Reference:
Yes

Supports Push Token Reference:
Yes

Attempt History:
Immutable operational history

Retention:
30 days

Contains Provider Credentials:
No
```

The key separation is:

```
Notification Delivery
        ↓
Aggregated user/channel state

Notification Delivery Attempt
        ↓
Individual provider/device execution

Provider Result
        ↓
SUCCESS / FAILED

Retry Policy
        ↓
Determines whether another attempt is created
```
