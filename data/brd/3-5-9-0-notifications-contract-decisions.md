---
pageId: "106496001"
title: "3.5.9.0. Notifications Contract Decisions"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-16T15:53:30.285Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/106496001/3.5.9.0.+Notifications+Contract+Decisions"
parentId: "90832897"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.9. Notification API Index"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.9.0. Notifications Contract Decisions

This page records the design decisions approved by Hardik Patel on 2026-10-10

The review corrections below preserve the agreed design and identify candidate-implementation gaps that must be resolved before merge.

This page records the approved decisions for the internal Notifications contracts:

- 3.5.9.9 Request Notification;

- 3.5.9.10 Schedule Notification;

- 3.5.9.11 Cancel Notification;

- 3.5.9.12 Resolve Notification Delivery Context.

These contracts are module-to-module calls inside the modular monolith, not HTTP APIs.

## Approved decisions

| ID | Decision |
| --- | --- |
| ND1 | **Scheduled transition.** A due `SCHEDULED` notification is claimed directly into `PROCESSING` by a conditional update. A cancellation can win until that claim does. This deliberately removes the intermediate `PENDING` window that 3.5.9.10 §49–50 described. A worker that crashes after claiming is recovered by stale-processing reconciliation. |
| ND2 | **No scheduled secrets.** A schedule may not carry secret variables (OTPs, token-bearing links). Immediate encrypted delivery is unchanged. |
| ND3 | **Cancellation authority.** Only the originating module may cancel, identified by its trusted application binding (ND6), never by a caller string. Authority is checked before anything about the notification's state, including whether it is already cancelled. |
| ND4 | **Delivery context, Phase 1.** 3.5.9.12 is **partially implemented**. Phase 1 must normalize outcomes, record reasons, enforce expiry and emit metrics; the submitted report says these are implemented, which remains subject to repository/CI verification. The side-effect-free `NotificationDeliveryContextResolver` (§7–8, 53, 66, 76) is deferred to Phase 2; this is an explicit contract deviation. Existing retry and defer behaviour is preserved. |
| ND5 | Typed failures. Notifications contract failures carry an internal NOTIFICATION\_\* code. Existing exception classes may retain legacy compatibility numbers during transition, without changing published HTTP error meanings. `6005` (403, "This module may not cancel this notification.") is the allocated internal-contract code for `NotificationCancellationNotAuthorizedException` (approved 2026-10-16); it is never returned by the public routes 3.5.9.1–3.5.9.8. See the public-code reconciliation below. Database outages and retryable concurrency failures stay retryable and are never permanent business refusals. |
| ND6 | **Module-bound clients.** Each requesting module receives a `NotificationClient` bound to its own source module by dependency injection in its own composition code. The bound module scopes `sourceModule`, idempotency and cancellation authority. Commands carry no `sourceModule`. No arbitrary `forModule(code)` factory is exposed to callers. |
| ND7 | **Mandatory idempotency.** `idempotencyKey` is required, non-blank, at most 200 characters, and scoped by the bound source module. |
| ND8 | **Replay by intent.** A replay is compared with the stored intent of the original request (see "Replay comparison"). An equivalent replay returns the original acceptance and never replaces secrets or restarts delivery. A different intent is `NOTIFICATION_IDEMPOTENCY_CONFLICT`. A new OTP, replacement invitation or resend needs its own business key. |
| ND9 | **Priority caps.** Each notification type has a maximum priority, which is separate from its default. An excessive override is rejected, never clamped (see "Priority caps"). |
| ND10 | **Request limits.** Five configurable limits apply to a command, before anything is stored (see "Request limits"). |
| ND11 | **Immediate Request.** `create()` rejects `scheduledAt`. `schedule()` validates its presence at runtime and requires a valid UTC time strictly in the future. |
| ND12 | **Result shapes.** The published result shapes are used. `status` describes the original acceptance, including on a replay; it does not mean the notification is still in that state. |
| ND13 | **Expiry flag.** `NOTIFICATION_EXPIRY_ENABLED` controls only the background expiry-normalization job. An expired notification never starts delivery or a retry, whatever cleanup flags say. |
| ND14 | **Cancellation reasons.** The reason is optional, taken from a fixed list, and recorded only in safe audit context. There is no free text and no new column. |
| ND15 | **Suppression reasons.** `USER_PREFERENCE` maps to `SUPPRESS`, and recipient ineligibility to `NOT_ELIGIBLE`. A disabled mandatory channel is a configuration failure (`FAILED`, `CHANNEL_NOT_ENABLED`), never silent preference suppression. |
| ND16 | **Actors.** Attribution belongs to the caller. User actors come from trusted authenticated context when available. Background and pre-authentication flows may have no user actor. The recipient's user id is never substituted as the requesting or cancelling actor. |
| ND17 | **Refused cancellations.** A refused cancellation is recorded as `NOTIFICATION_CANCELLATION_DENIED` through the durable Audit pipeline, outside the rejected mutation transaction. An audit failure never authorizes the cancellation. Ordinary state races are operational diagnostics, not audit events. |
| ND18 | **Scheduler interval** (11 October). `NOTIFICATION_SCHEDULER_POLL_INTERVAL_SECONDS` defaults to `60`, as 3.3.10.2 specifies. It stays configurable, and a deployment may explicitly set `30`. It controls only when due scheduled notifications are discovered (and recovery of immediate ones whose post-commit dispatch was missed). Immediate notifications, including Identity's OTPs, are dispatched as soon as they are stored. |
| ND19 | **Source-module codes** (11 October). Source modules are upper-case domain codes (`IDENTITY`, `AUTHORIZATION`, …), defined by a stable domain-code catalogue, not inferred dynamically from folder names. Folder-to-code mappings are explicit in trusted composition code. They come only from the module-bound client (ND6). Folder names stay lower-case. Rows stored under the earlier lower-case codes stay compatible (see "Source-module migration"). An existing idempotency key can never create a second notification. |
| ND20 | **Request field names** (11 October). Commands use the published names: `notificationType`, `requestedChannels`, and audiences as `audienceType` with `audienceValue`. Callers, DTOs, tests and serialized examples must change together. `sourceModule` stays out of commands (ND6). Two extensions: `audienceScope` and `explicitEmailAddress` (see "Audience selectors"). |
| ND21 | **Optional PUSH without a device** (11 October). This amends 3.5.9.12 §47, which said `FAILED`. Suppression is final: no provider attempt and no retry. Successful EMAIL or IN\_APP delivery is not made partial by a suppressed optional PUSH. See "PUSH without an active device". |
| ND22 | **Preferences and delivery context** (15 October). Resolution order is fixed: mandatory channel → explicit TYPE + channel override → explicit CATEGORY + channel override (against the `notifications.category` snapshot at dispatch and at send time) → marketing consent default (`NOTIFICATION_MARKETING_DEFAULT_ENABLED`, `false`) → channel default → platform default. The precedence, mandatory-channel, marketing-enforcement and broadcast-enforcement switches are retired; a leftover value is ignored with one startup warning naming the key. **Mandatory channels.** When a trusted request names channels and omits an ACTIVE mandatory channel of the type, the resolver adds that mandatory channel. It does not reject the request **for that omission**. This is the only relaxation. Every other rule still applies and still rejects or fails as specified:<br>- invalid channel or type validation (a requested channel with no active mapping is rejected, 3.6.9.2 §12);<br>- scheduling restrictions;<br>- priority caps;<br>- secret-payload rules;<br>- recipient eligibility.<br><br>A mandatory path that is broken (the mapping is INACTIVE, the channel is disabled in the environment, or a mandatory type has no ACTIVE mandatory mapping) is a FAILED delivery with `CHANNEL_NOT_ENABLED`. It never falls back to optional channels and is never `USER_PREFERENCE`.<br><br>Preference suppression records `USER_PREFERENCE` and the `preference_suppressed` metric at dispatch and at send time. Expired notifications are never delivered. A preference-changing PUT commits only with its transactional `USER_PREFERENCE_CHANGED`; if Audit cannot durably accept it, the change rolls back with `503 / 6008`. SECURITY\_ALERT is category `SYSTEM`, seeded only after snapshot evaluation is deployed to every running instance. DEVICE\_REVOKED, when its owner introduces it, is category `SYSTEM` with a mandatory EMAIL channel. 3.5.9.12 stays PARTIAL. |

## In-app inbox decisions (2026-10-15)

These decisions govern 3.5.9.1 List My Notifications, 3.5.9.2 Get My Notification, 3.5.9.3 Mark Notification Read, 3.5.9.4 Archive Notification, 3.5.9.5 Dismiss Notification and 3.5.9.6 Get Unread Badge Count.

| ID | Decision |
| --- | --- |
| NI1 Lifecycle | UNREAD→READ, READ→ARCHIVED, UNREAD→DISMISSED. Dismiss from READ or ARCHIVED → `409 / 6002`. Mark Read or Archive on a valid ARCHIVED row (with `read_at`) → `200` no-op that stays ARCHIVED. Repeats keep the original timestamps. |
| NI2 Integrity | An ARCHIVED row without `read_at` is shown as stored (`readAt: null`) in List and Get. Every inbox mutation on it → `409 / 6002`. A DELIVERED IN\_APP row with NULL `in_app_status` is not an inbox item: never listed or counted, and Get or any mutation → `404 / 6001`. Both conditions emit bounded integrity telemetry. Timestamps are never fabricated and rows are never silently deleted. Two CHECK constraints prevent new violations; they are deployed only after a clean preflight. |
| NI3 Switches | Archive or Dismiss disabled → `403 / 6003`, with the typed `NOTIFICATION_FEATURE_DISABLED` internally. No unread-badge gate. `NOTIFICATION_IN_APP_UNREAD_COUNT_ENABLED` and `NOTIFICATION_IN_APP_MARK_READ_EXPLICIT_ONLY` are retired; a leftover value is ignored with one startup warning naming the key. GET never marks read. Inbox reads, the count and Mark Read work while production or dispatch is disabled. |
| NI4 Concurrency | State-predicate conditional update. If 0 rows change, exactly one re-read: achieved → `200` no-op; prohibited → `409 / 6002`; not visible → `404 / 6001`; outage or bound exhausted → typed transient failure (`503 / 6008` at HTTP). Never overwrite the winner. |
| NI5 List | Default UNREAD + READ. ARCHIVED and DISMISSED only through an explicit filter. Category validated against `NOTIFICATION_CATEGORY`. Type validated against the catalogue in any status. Sort by `created_at`, then id. |
| NI6 Retention | One server UTC `now` per request; `cutoff = now − NOTIFICATION_IN_APP_RETENTION_DAYS × 24 h`. Visible if and only if `notification_deliveries.created_at >= cutoff`. The same predicate and value apply to List, count, Get and every mutation statement in the request. Cleanup deletes if and only if `created_at < cutoff`, using its own clock reading. A row deleted by cleanup during a request ends as `404 / 6001` after the re-read. |
| NI7 Dates | `from`/`to` filter `created_at` inclusively and are intersected with retention. A range entirely before the window → `200`, empty page, `total 0`. Get or a mutation outside the window → `404 / 6001`. |
| NI8 Expiry | A delivered item stays visible after the parent's `expires_at` until retention ends. Expiry stops further delivery and does not extend retention. Delivered items cannot be withdrawn (3.5.9.11). |
| NI9 Audit | No Audit event for fetch, read, archive or dismiss. State columns and operational telemetry are the record. |
| NI10 Session | All inbox GETs are passive session reads, with no dependence on any client polling assertion. Only mutations count as meaningful activity. |
| NI11 HTTP | `Cache-Control: no-store` on every response. Reads 120 per IP and 60 per user per minute; mutations 60 per IP and 20 per user per minute; per-route counter keys in the shared SQL limiter; `429 / 6009` + `Retry-After`; limiter unreachable → `503 / 6008`. |

## Command and result DTOs

### Request Notification (3.5.9.9)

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

### Audience selectors

```typescript
interface NotificationAudienceRequest {
  audienceType: 'USER' | 'ROLE' | 'TENANT' | 'REGION' | 'BRANCH' | 'ALL_USERS'
  audienceValue?: string             // required for every type except ALL_USERS, which must omit it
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

### Schedule Notification (3.5.9.10)

```typescript
// notifications.schedule(command)
interface ScheduleNotificationCommand extends Omit<RequestNotificationCommand, 'secretVariables'> {
  scheduledAt: Date                      // valid UTC, strictly in the future, ≥ lead time
  secretVariables?: never                // also rejected at runtime
}

interface ScheduledNotificationAcceptance extends NotificationAcceptance {
  status: 'SCHEDULED'
  scheduledAt: Date
  expiresAt?: Date
}
```

```json
{
  "notificationId": "3c0d5e7a-6b1f-4f2a-8e9d-0a1b2c3d4e5f",
  "status": "SCHEDULED",
  "accepted": true,
  "duplicate": true,
  "requestedAt": "2026-10-11T09:00:00.000Z",
  "scheduledAt": "2026-10-12T09:00:00.000Z",
  "expiresAt": "2026-10-12T21:00:00.000Z"
}
```

Example schedule command, serialized:

```json
{
  "notificationType": "SYSTEM_MAINTENANCE",
  "idempotencyKey": "MAINTENANCE:WINDOW-100:NOTICE",
  "audiences": [{"audienceType": "ALL_USERS"}],
  "requestedChannels": ["IN_APP"],
  "templateVariables": {"maintenanceStart": "2026-10-12T10:00:00.000Z"},
  "priority": "HIGH",
  "scheduledAt": "2026-10-12T09:00:00.000Z",
  "expiresAt": "2026-10-12T21:00:00.000Z"
}
```

Due schedules are discovered every `NOTIFICATION_SCHEDULER_POLL_INTERVAL_SECONDS` (default `60`, ND18).

### Cancel Notification (3.5.9.11)

```typescript
// notifications.cancel(command)
interface CancelNotificationCommand {
  notificationId: string
  cancellationReason?:
    | 'REQUEST_WITHDRAWN'
    | 'BUSINESS_EVENT_CANCELLED'
    | 'RESOURCE_NO_LONGER_AVAILABLE'
    | 'SUPERSEDED'
    | 'SECURITY_POLICY'
  cancelledByUserId?: string             // the caller's trusted user, when one acted
}

interface NotificationCancellation {
  notificationId: string
  status: 'CANCELLED'
  cancelledAt: Date
  cancelledByUserId?: string
  alreadyCancelled: boolean              // original time and actor kept
  correlationId?: string
}
```

```json
{
  "notificationId": "8b9f0c1e-1c2d-4e5f-9a0b-1c2d3e4f5a6b",
  "status": "CANCELLED",
  "cancelledAt": "2026-10-11T09:05:00.000Z",
  "alreadyCancelled": false
}
```

Example cancellation command, serialized:

```json
{
  "notificationId": "8b9f0c1e-1c2d-4e5f-9a0b-1c2d3e4f5a6b",
  "cancellationReason": "REQUEST_WITHDRAWN"
}
```

### Resolve Notification Delivery Context (3.5.9.12), Phase 1

| Internal outcome | Normalized decision | Reasons |
| --- | --- | --- |
| Policy `PROCEED`, preparation `READY` | `DELIVER` | — |
| Policy `SUPPRESS` | `SUPPRESS` | `USER_PREFERENCE`, `CHANNEL_NOT_ENABLED` (optional channel) |
| Preparation `SUPPRESS` | `SUPPRESS` | `NO_ACTIVE_PUSH_DESTINATION` (optional PUSH, ND21) |
| Policy `SUPPRESS` (recipient) | `NOT_ELIGIBLE` | `RECIPIENT_NOT_ELIGIBLE` |
| Policy `CANCEL` / `EXPIRE` | `NOT_ELIGIBLE` | `NOTIFICATION_CANCELLED` / `NOTIFICATION_EXPIRED` |
| Policy `FAIL`, preparation `FAILED` | `FAILED` | `MAX_ATTEMPTS_EXCEEDED`, `CHANNEL_NOT_ENABLED` (mandatory channel), `NO_ACTIVE_PUSH_DESTINATION` (mandatory PUSH), template, destination and attachment reasons |
| `DEFER`, `SKIP`, waiting for a key | — (not an outcome; retried or left alone) | — |

A persisted suppressed delivery retains its normalized reason in the approved failure/reason storage. The reported implementation uses `notification_deliveries.failure_code`; verify the repository mapping to the entity contract rather than adding another synonymous column.

**Phase 2 gap.** The resolve command and full result DTO of §7–8 are not yet exposed as a separate, repeatable, side-effect-free call.

### PUSH without an active device

| Situation | Outcome |
| --- | --- |
| Optional PUSH; the authoritative device lookup succeeds and finds no active registration | `SUPPRESS`, `NO_ACTIVE_PUSH_DESTINATION`; no provider attempt and no retry |
| Mandatory PUSH; no active registration | `FAILED`, `NO_ACTIVE_PUSH_DESTINATION`; an actionable failure, audited |
| The identity/device lookup is temporarily unavailable | Transient: retried as `INTERNAL_DELIVERY_ERROR`, never suppressed |

- **Recipient status.** A suppressed delivery doesn't count against its recipient. Delivered EMAIL or

IN\_APP alongside a suppressed optional PUSH is `COMPLETED`, not `PARTIALLY_FAILED`.

- **Observability.** The suppression reason and the `notifications.no_active_push_destination`

metric are kept.

- **Configuration.** Keep `NOTIFICATION_PUSH_NO_ACTIVE_DEVICE_BEHAVIOR=SUPPRESS` for optional PUSH in the approved baseline. It never suppresses mandatory PUSH or a failed authoritative lookup. A deployment setting that changes this classification requires an explicitly documented policy amendment; it is not an unrestricted override of ND21.

## Failure catalogue and retry classification

Notifications contract failures expose a typed internal `code`. The four internal contracts have no HTTP endpoint or response envelope. The numeric column below describes reported legacy exception compatibility, not new public HTTP allocations.

| Internal code | Class / classification | Legacy internal compatibility number | Caller action |
| --- | --- | --- | --- |
| `NOTIFICATION_TYPE_INVALID`, `_TYPE_INACTIVE`, `_AUDIENCE_INVALID`, `_TEMPLATE_VARIABLES_INVALID`, `_CHANNEL_INVALID`, `_PRIORITY_INVALID`, `_EXPIRY_INVALID`, `_REQUEST_TOO_LARGE`, `_SCHEDULE_TIME_INVALID`, `_TYPE_SCHEDULING_NOT_ALLOWED` | `NotificationRequestRejectedException` (refusal) | `6004` | Fix the request; do not retry unchanged |
| `NOTIFICATION_IDEMPOTENCY_CONFLICT` | `NotificationStateConflictException` (refusal) | `6002` | Use a new key for a different request |
| `NOTIFICATION_STATE_NOT_CANCELLABLE` | `NotificationStateConflictException` (permanent lifecycle refusal after re-read) | `6002` | Do not retry the same impossible transition |
| `NOTIFICATION_CONCURRENCY_CONFLICT` (retryable storage/claim contention) | `NotificationTransientFailureError`, not a business exception | — | Re-read and retry safely; an already-cancelled row is idempotent success, and PROCESSING is a lifecycle refusal |
| `NOTIFICATION_NOT_FOUND` | `NotificationNotFoundException` (refusal) | `6001` | None |
| `NOTIFICATION_CANCELLATION_NOT_AUTHORIZED` | `NotificationCancellationNotAuthorizedException` (refusal, audited) | `6005` (403, "This module may not cancel this notification."); allocated internal-contract code, never returned by 3.5.9.1–3.5.9.8 | None; only the owner may cancel |
| `NOTIFICATION_SCHEDULING_DISABLED`, `_CANCELLATION_DISABLED`, `_FEATURE_DISABLED` | `NotificationFeatureDisabledException` | `6003` | Hold and retry once the capability is on |
| `NOTIFICATION_DURABLE_ACCEPTANCE_FAILED`, `_SCHEDULE_PERSISTENCE_FAILED`, `_CANCELLATION_PERSISTENCE_FAILED` | `NotificationTransientFailureError` (**not** a business exception) | — | Create/schedule: retry with the same key; cancel: retry the same target command after state re-read |
| `NOTIFICATION_REQUEST_INVALID` | Refusal (extension: field lengths, attachments, source fields, key presence, `scheduledAt` on Request, unknown cancellation reason) | `6004` | Fix the request |
| `NOTIFICATION_STATE_CONFLICT` | Refusal (extension: other lifecycle conflicts, such as in-app transitions) | `6002` | Read the current state |
| `NOTIFICATION_TRANSIENT_FAILURE` (inbox/preferences outage, limiter store unreachable, exhausted bounded re-read) | `NotificationTransientFailureError`, retryable; mapped to HTTP `503 / 6008` only by the public controllers; never a permanent refusal for internal callers | — (no legacy number) | Retry later |

Identity's alert relay follows this classification:

- `NotificationFeatureDisabledException` → hold for an hour;

- any other `BusinessException` → dead-letter;

- anything else → retry with backoff.

### Public error-code reconciliation

**Supersession of the published preference codes (approved 2026-10-15).** 3.5.9.8 (§24, §44, §65–67) and 3.5.9.7 (§59) published `6003` as "preference not user-configurable" and `6004` as "preference modified by another request". Those numbers were already registered with other meanings, which are kept: `6003` (HTTP 403) and `6004` (HTTP 422, internal contracts only) as listed in the canonical table below. The preference meanings are **reallocated, not reinterpreted**: `6006` (409) and `6007` (409). No client may rely on the earlier preference meanings of `6003`/`6004`. Messages for every code: the canonical table below.

**Canonical public messages — Notifications HTTP endpoints 3.5.9.1–3.5.9.8 (approved 2026-10-15).** Every API page uses exactly these messages. Messages are fixed: ids, states, capability names and reasons are never placed in the public message; they go to logs only.

| appCode | HTTP | Public message | Returned by | Allocation |
| --- | --- | --- | --- | --- |
| `0000` | 500 | Unexpected system failure | all; unexpected, unclassified failure only | platform, registered |
| `0001` | 400 | Validation failed | all with input (malformed id, filter, date, body) | platform, registered |
| `0003` | 413 | Request payload too large | Preferences PUT (32 KiB endpoint cap; the stricter shared limit wins) | platform, registered |
| `6001` | 404 | Notification could not be found | Get, Mark Read, Archive, Dismiss: missing, not owned, wrong channel, not delivered, no in-app state, outside retention | registered |
| `6002` | 409 | Notification state does not permit this operation | Mark Read, Archive, Dismiss: prohibited transition, including any mutation of an ARCHIVED row without `read_at` | registered |
| `6003` | 403 | Notification feature is disabled in this environment | Archive or Dismiss switched off; Preferences PUT when preferences are disabled | registered (meaning kept; see the supersession paragraph above) |
| `6005` | 403 | This module may not cancel this notification. | internal contracts only; never returned by 3.5.9.1–3.5.9.8 (`NotificationCancellationNotAuthorizedException`, owner-module cancellation authority refused) | registered |
| `6006` | 409 | Notification preference is not user-configurable | Preferences PUT | approved 2026-10-15 |
| `6007` | 409 | Notification preference was modified by another request | Preferences PUT | approved 2026-10-15 |
| `6008` | 503 | Notification service temporarily unavailable | all; known temporary SQL/dependency outage, limiter store unreachable, exhausted bounded re-read. HTTP boundary only: inside the platform this stays the retryable `NotificationTransientFailureError` | approved 2026-10-15 |
| `6009` | 429 | Notification request rate limit exceeded | all; per-route budget exceeded. Always with `Retry-After` | approved 2026-10-15 |

`6004` (422, request rejected) and `6005` (403, cancellation not authorized) are internal-contract codes and are never returned by 3.5.9.1–3.5.9.8; `6005` is listed above because its message is allocated. Authentication and session failures use the shared Identity contract codes and messages.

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

## Replay comparison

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

## Source-module migration

- **Migration.** `20261011140000_notification_source_module_codes` upper-cases

`notifications.source_module`.

- **Collisions.** It refuses to run if two notifications share an idempotency key under codes that

differ only in case, rather than merge them. Check the actual deployed collation and unique index; do not assume collisions are impossible.

- **Rolling deployments.** The application also looks keys up under the lower-case form and compares

ownership without case. A lower-case row (from before the migration, or written by an older instance during a rolling deployment) still replays and cancels as its module's.

- **Identity's outbox.** Rows queued under the earlier request field names are translated by

Identity's relay instead of being refused.

## Priority caps

| Notification type | Maximum priority |
| --- | --- |
| `LOGIN_OTP` | `CRITICAL` |
| `ACTIVATION_OTP` | `CRITICAL` |
| `PASSWORD_RESET` | `CRITICAL` |
| `USER_INVITATION` | `CRITICAL` |
| `SECURITY_ALERT` | `CRITICAL` |
| `DEVICE_REVOKED` | `CRITICAL` — default and Identity-requested HIGH |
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

- **Release order.** Apply the follow-up schema migration and reconcile/verify caps for all existing types before enabling enforcing application instances. Verify LOGIN\_OTP, PASSWORD\_RESET and USER\_INVITATION accept CRITICAL. Run seeding during a controlled rollout before traffic is switched; a window that refuses Identity authentication/recovery messages is unacceptable. Unknown custom types with a missing cap still use their own default. ACTIVATION\_OTP is a seeded type (3.7.5, 3.7.6) with maximum priority `CRITICAL`.

## Request limits

| Setting | Default | Meaning |
| --- | --- | --- |
| `NOTIFICATION_REQUEST_MAX_AUDIENCES` | 500 | Audience selectors per command, before recipient expansion. The resolved-recipient cap (`NOTIFICATION_MAX_RECIPIENTS_PER_NOTIFICATION`, 45,000) is separate and unchanged |
| `NOTIFICATION_REQUEST_MAX_TEMPLATE_VARIABLES_BYTES` | 16384 | Global template variables, recipient-specific non-secret variables and secret variables together, UTF-8 JSON |
| `NOTIFICATION_REQUEST_MAX_NAVIGATION_BYTES` | 2048 | The navigation target, UTF-8 JSON |
| `NOTIFICATION_REQUEST_MAX_REQUESTED_CHANNELS` | 5 | Distinct requested channels; each still subject to channel policy |
| `NOTIFICATION_REQUEST_MAX_TOTAL_BYTES` | 65536 | The whole command, including attachment references and secrets; attachment binaries follow their own limits |

Exceeding any limit returns `NOTIFICATION_REQUEST_TOO_LARGE`, checked before anything else.

## Audit events

| Event | When | Result | Context |
| --- | --- | --- | --- |
| `NOTIFICATION_CANCELLED` | A cancellation is applied, in the same transaction | `SUCCESS` | Actor (user or caller module as a service), notification, optional `cancellationReason` |
| `NOTIFICATION_CANCELLATION_DENIED` (producer event registered in the linked catalogue documentation; repository validation registration remains required) | A module tried to cancel a notification it doesn't own; written durably outside the refused change | `DENIED` | Safe metadata reason `NOT_OWNING_MODULE`; resource `NOTIFICATION` and its id; metadata `requestingModule`, `owningModule`, `cancellationReason`; no payload or secret |

## Metrics

All are on the `brownbox.notifications` meter, labelled by `decision`, `channel` and `reason` vocabulary only:

- `notifications.delivery_context_resolution_total`;

- `..._resolution_success`;

- `..._suppressed`;

- `..._not_eligible`;

- `..._failed`;

- `notifications.template_resolution_failed`;

- `..._destination_resolution_failed`;

- `..._no_active_push_destination`;

- `..._preference_suppressed`;

- `notifications.delivery_context_resolution_latency` (histogram, ms).

## Migrations

These are candidate follow-up migrations reported by Claude, not independently verified database execution. Applied migrations must not be edited. The legacy-intent safety and rollout requirements above are release gates.

| Migration | Change |
| --- | --- |
| `20261011120000_notification_request_intent` | `notifications.request_intent_hash BINARY(32) NULL`, no backfill |
| `20261011130000_notification_type_max_priority` | `notification_types.max_priority NVARCHAR(20) NULL`, `CK_notification_types_max_priority`, `CK_notification_types_priority_order`; seeded by the type seeder |
| `20261011140000_notification_source_module_codes` | Upper-cases `notifications.source_module`; refuses on a case-only key collision |

## Contract deviations and amendments recorded

- **3.5.9.10 §49–50.** The intermediate `PENDING` step after the scheduler is not used (ND1).

- **3.5.9.12 §7–8, 53, 66, 76.** The side-effect-free resolver is deferred to Phase 2 (ND4).

- **3.5.9.12 §47 (amended).** An optional PUSH with no active device is `SUPPRESS`, not `FAILED`;

mandatory PUSH still fails (ND21).

- **3.5.9.9 §15–16 (extended).** `audienceScope` carries the parent ids a region, branch or scoped

role needs, and `explicitEmailAddress` is accepted on `USER` selectors (ND20).

- **3.5.9.9 §36, 3.5.9.10 §9.** `sourceModule` is supplied by the bound client, never by the

caller's command (ND6). The values are upper-case codes (ND19).

- **Extension codes.** `NOTIFICATION_REQUEST_INVALID`, `NOTIFICATION_FEATURE_DISABLED` and

`NOTIFICATION_STATE_CONFLICT` cover checks the specifications leave to the implementation.

- **Application codes.** 3.5.9.9 §64 says internal failures don't need `600x` codes. They keep them for HTTP compatibility. `6005` (403, "This module may not cancel this notification.") is the allocated internal-contract code for `NotificationCancellationNotAuthorizedException` (approved 2026-10-16); it is never returned by 3.5.9.1–3.5.9.8. Published preference codes `6003`/`6004` are superseded by `6006`/`6007` (2026-10-15); `6003`/`6004` keep their registered meanings (ND5 compatibility unchanged).

- **3.5.9.12 §19 (amended 2026-10-15).** Intersecting requested channels with the active configuration never drops an omitted ACTIVE mandatory channel; the mandatory-channel rule of ND22 applies.

- **3.5.9.1–3.5.9.6 (amended 2026-10-15).** The in-app inbox pages follow NI1–NI11 where their earlier text conflicts.

## Review and release gates

- Full local validation with real argon2 and PR CI, including Identity hold/permanent/retry behavior.

- Conflicting/concurrent and late equivalent replays; null-hash legacy safety; uppercase migration collision checks.

- Owner binding cannot be overridden, including cancellation of an already-cancelled notification.

- Cancel/claim races; durable denial Audit success and Audit outage; expiry with cleanup disabled.

- Cap metadata is verified before new enforcement handles traffic; all current Identity CRITICAL requests remain accepted.

- Optional no-device suppression preserves successful other-channel aggregation; lookup outages and mandatory failures are not suppressed.

- -   Inbox (2026-10-15):

        - the lifecycle matrix, including ARCHIVED without `read_at` (`409` on Mark Read, Archive and Dismiss; `readAt: null` in List and Get) and NULL `in_app_status` (excluded from List and count, `404` on Get and mutations);

        - bounded re-read races (read vs dismiss, archive vs dismiss, cleanup deleting the row between lookup and update → `404`);

        - the retention boundary (exactly N × 24 h visible, N × 24 h + 1 ms hidden) with cleanup disabled;

        - a date range entirely before the window → `200` empty with `total 0`;

        - default and explicit filters; unknown category or type → `400`; inactive type accepted;

        - `403 / 6003` when Archive or Dismiss is disabled;

        - `503 / 6008` on an injected SQL outage and on a limiter outage, with the internal error staying retryable;

        - `429 / 6009` + `Retry-After`;

        - `no-store` on success and error;

        - passive reads do not move `last_activity_at`;

        - each retired key produces one startup warning naming the key and not its value;

        - CHECK preflight evidence attached;

        - A query-plan check with a seeded high-volume user. The local check was reported completed on 2026-10-16

            - A repeat on the target tier.

            - A tech-lead decision on residual parameter sensitivity of the count statements: accept it or adopt the denormalized `user_id` follow-up. That follow-up is not approved by publication.

            No numeric performance target is defined; one must be set if this gate is to pass or fail on numbers.

    Correct public preference-code mapping and registered Audit event validation, with no secrets in diagnostics.

The side-effect-free resolver remains Phase 2. This document approves design behavior; implementation completion is established by repository review and CI rather than by this publication.
