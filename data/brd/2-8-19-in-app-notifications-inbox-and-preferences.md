---
pageId: "117178409"
title: "2.8.19. In-App Notifications Inbox and Preferences"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-12-07T16:32:29.554Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117178409/2.8.19.+In-App+Notifications+Inbox+and+Preferences"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["notifications"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.19. In-App Notifications Inbox and Preferences

**Source.** Verified against the repository code on 2026-12-07 (commit `f42e3cd4`, `dev` line). The routes, budgets and error codes below are unchanged since the first check. For exact fields use Swagger.

## When this flow applies

A signed-in user sees an unread badge, opens their in-app inbox, reads, archives or dismisses items, and edits which notifications they receive on each channel. The inbox is personal: every route acts on the caller's own notifications. No permission is needed.

## APIs used

| API | Notes |
| --- | --- |
| `GET /api/v1/notifications/unread-count` | `{unreadCount}`. The only route designed for polling. Passive. |
| `GET /api/v1/notifications` | Paged list (`meta`). Default shows `UNREAD` and `READ`. Passive; never marks anything read. |
| `GET /api/v1/notifications/{notificationDeliveryId}` | One item with `shortBody`, `locale` and `sourceResource.sourceEventType`. Passive; never marks read. |
| `POST /api/v1/notifications/{notificationDeliveryId}/read` | No body. `{notificationDeliveryId, inAppStatus, readAt}` |
| `POST /api/v1/notifications/{notificationDeliveryId}/archive` | No body. `{notificationDeliveryId, inAppStatus: ARCHIVED, readAt, archivedAt}`. Only from `READ`. |
| `POST /api/v1/notifications/{notificationDeliveryId}/dismiss` | No body. `{notificationDeliveryId, inAppStatus: DISMISSED, dismissedAt}`. Only from `UNREAD`. |
| `GET /api/v1/notifications/preferences` | `{preferences: [...]}`, each with a `rowVersion`. |
| `PUT /api/v1/notifications/preferences` | `{preferences: [1–100 items]}`, body up to 32 KiB. Atomic. Returns the full model with new `rowVersion`s. |

All responses are `Cache-Control: no-store`. The GETs are passive: polling the badge does **not** keep the session alive (2.8.4). Mutations do renew it.

### List filters

| Parameter | Values |
| --- | --- |
| `inAppStatus` | One of `UNREAD`, `READ`, `ARCHIVED`, `DISMISSED`. Omitted: `UNREAD` and `READ`. Archived and dismissed items appear only when asked for. |
| `category` | `TRANSACTIONAL`, `OPERATIONAL`, `SYSTEM`, `MARKETING`, `BROADCAST` |
| `notificationType` | A catalogue code. Unknown → `400 / 0001`. |
| `from`, `to` | ISO 8601 **with an offset** (`Z` or `+05:30`), inclusive on `createdAt`. `from` after `to` → `400 / 0001`. |
| `sortDirection` | `ASC` or `DESC` (default) on `createdAt`. |
| `page`, `limit` | 1-based, `limit` 1–100, default 20. |

Only items from the last **90 days** are visible (`NOTIFICATION_IN_APP_RETENTION_DAYS`). Anything older, someone else's, or not an in-app delivery answers `404 / 6001`, including on read, archive and dismiss.

### Item fields

`notificationDeliveryId`, `notificationId`, `notificationType`, `category`, `priority` (`LOW`, `NORMAL`, `HIGH`, `CRITICAL`), `title` (may be absent), `body`, `inAppStatus`, `createdAt`, `deliveredAt`, `readAt` (null until read), `archivedAt`, `dismissedAt`, `navigationTarget` (a free object such as `{targetType, resourceType, resourceId, action}` for deep links), `sourceResource {sourceModule, resourceType?, resourceId?}`.

## State machine

```
UNREAD --read--> READ --archive--> ARCHIVED
UNREAD --dismiss--> DISMISSED
```

| Action | from `UNREAD` | from `READ` | from `ARCHIVED` | from `DISMISSED` |
| --- | --- | --- | --- | --- |
| read | → `READ` | `200`, no change | `200`, no change | `409 / 6002` |
| archive | `409 / 6002`: read it first | → `ARCHIVED` | `200`, no change | `409 / 6002` |
| dismiss | → `DISMISSED` | `409 / 6002` | `409 / 6002` | `200`, no change |

Show **Archive** only on read items (or call read, then archive) and **Dismiss** only on unread items. Dismiss never sets `readAt`. Repeats are idempotent and return the stored timestamps.

## Sequence: badge, inbox and actions

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  loop Every 30–60 s while the app is open
    FE->>API: GET /notifications/unread-count
    alt 200
      API-->>FE: {unreadCount}
    else 429 / 6009
      API-->>FE: Slow down, wait Retry-After
    end
  end

  U->>FE: Open the inbox
  FE->>API: GET /notifications?page=1&limit=20
  API-->>FE: 200 [{notificationDeliveryId, title, body, inAppStatus, createdAt, navigationTarget, ...}] + meta

  U->>FE: Open one item
  FE->>API: GET /notifications/{id}
  alt 200
    API-->>FE: item (still UNREAD)
    FE->>API: POST /notifications/{id}/read
    API-->>FE: 200 {inAppStatus: READ, readAt}
    FE->>FE: Decrement the badge, or re-fetch unread-count
  else 404 / 6001
    API-->>FE: Gone, not yours, or older than 90 days: refresh the list
  end

  U->>FE: Archive
  FE->>API: POST /notifications/{id}/archive
  alt 200
    API-->>FE: {inAppStatus: ARCHIVED, readAt, archivedAt}
  else 409 / 6002
    API-->>FE: Not READ yet (or already dismissed)
  else 403 / 6003
    API-->>FE: Archiving is switched off, hide the action
  end

  U->>FE: Dismiss an unread item
  FE->>API: POST /notifications/{id}/dismiss
  alt 200
    API-->>FE: {inAppStatus: DISMISSED, dismissedAt}
  else 409 / 6002
    API-->>FE: Already read or archived
  end
```

## Sequence: preferences

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Open "Notification settings"
  FE->>API: GET /notifications/preferences
  API-->>FE: 200 {preferences: [{preferenceScope, notificationType | category, channel, userPreference, effectiveEnabled, isMandatory, isConfigurable, source, rowVersion, ...}]}
  FE->>FE: Render toggles; disable rows with isMandatory or isConfigurable=false
  U->>FE: Change some toggles, then Save
  FE->>API: PUT /notifications/preferences {preferences: [{preferenceScope, notificationType?, category?, channel, isEnabled, rowVersion?}]}
  alt 200
    API-->>FE: full model with new rowVersions
  else 409 / 6007
    API-->>FE: Changed elsewhere, or rowVersion missing/stale: GET again, merge, retry
  else 409 / 6006
    API-->>FE: That preference isn't user-configurable
  else 400 / 0001
    API-->>FE: Shape error, duplicate target, unknown type, malformed rowVersion
  else 403 / 6003
    API-->>FE: Preference editing is switched off (GET still works)
  else 413 / 0003
    API-->>FE: Body over 32 KiB
  else 503 / 6008
    API-->>FE: Nothing saved. Retry
  end
```

### Preference item rules

| Field | Rules |
| --- | --- |
| `preferenceScope` | `TYPE` or `CATEGORY`. |
| `notificationType` | Required for `TYPE` (`^[A-Z0-9_]+$`). |
| `category` | Required for `CATEGORY`. |
| `channel` | `EMAIL`, `PUSH`, `IN_APP`, `SMS`, `WHATSAPP`. |
| `isEnabled` | `true`, `false`, or `null` to go back to the default. |
| `rowVersion` | Echo the value from GET when the entry has one; omit or `null` when it is `null`. A missing or stale value is `409 / 6007`. |

The PUT is checked in this order: body size (`413 / 0003`), budget (`429 / 6009`), feature switch (`403 / 6003`), shape (`400 / 0001`), configurability (`409 / 6006`), concurrency (`409 / 6007`), then the audit write (`503 / 6008`, nothing saved). All items succeed or none do.

## Response handling

| Response | Frontend action |
| --- | --- |
| `400 / 0001` | Field messages. Bad filter, non-UUID id, bad date offset, `from` after `to`, bad preference shape. |
| `403 / 6003` | Archive, dismiss or preference editing is switched off. Hide the action. |
| `404 / 6001` | Not found: missing, not the caller's, not in-app, not delivered, or older than 90 days. Refresh the list. |
| `409 / 6002` | The item's state doesn't allow this action. See the state machine. |
| `409 / 6006` | Preference not configurable (mandatory, inactive or locked). Render it read-only. |
| `409 / 6007` | Concurrent change or `rowVersion` problem. Re-GET, merge, retry. |
| `413 / 0003` | PUT body over 32 KiB. |
| `429 / 6009` | Wait `Retry-After`. Reads allow 120 per IP and 60 per user per minute; writes 60 and 20. |
| `503 / 6008` | Temporarily unavailable. Retry; nothing was saved. |

## Rules to know

- **Badge polling** shares the per-user budget across tabs: 60 reads a minute in total. Poll every 30–60 seconds, from one tab, and update the badge locally after read, archive or dismiss.

- **Opening an item does not mark it read.** Call `POST .../read` explicitly when the user opens it.

- **Archive requires read first.** From `UNREAD`, call read and then archive.

- **Deep links** come from `navigationTarget`; treat it as an opaque object the UI maps to routes.

- Items older than 90 days disappear from the inbox and from all actions.

## What reaches the inbox, and what the settings screen shows

- Only types that have an `IN_APP` channel appear in the inbox. Today those are `PASSWORD_CHANGED`, `SYSTEM_MAINTENANCE` and `SECURITY_ALERT` (in-app is mandatory for these three, email too), `APPROVAL_REQUESTED`, `APPROVAL_APPROVED`, `APPROVAL_REJECTED`, `REPORT_READY`, `BROADCAST_MESSAGE`, `MARKETING_CAMPAIGN`, `TARGET_REASSIGNMENT_REQUESTED`, `TARGET_REASSIGNMENT_APPROVED` and `TARGET_REASSIGNMENT_REJECTED`. Whether one is created for a given event depends on the module that raises it.

- **Email-only types never appear in the inbox or in the settings list:** invitation, login, activation and step-up codes, password reset, welcome-back (`USER_REACTIVATED`), device revoked and the bank payment-details email. Their text (for example how long a code is valid, now shown in minutes) is email content only; no screen change is needed.

- **Mandatory rows.** Mandatory channels (for example `IN_APP` for `SECURITY_ALERT`) come back with `isMandatory: true` and `isConfigurable: false`. Render them as locked; sending a value for them is `409 / 6006`. `PUSH` is never mandatory.

- Each preference row also carries `preferenceId`, `overrideSource` and `effectiveFrom` (all `null` when the user has no saved row). `source` names which rule decided `effectiveEnabled`.

- `GET /notifications/preferences` still works when preference editing is switched off; only the PUT answers `403 / 6003`. Archive and dismiss each have their own switch, also `403 / 6003`.

- `POST .../read` on an item that was archived without ever being read, or on a dismissed one, is `409 / 6002`.
