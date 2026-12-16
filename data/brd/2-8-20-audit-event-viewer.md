---
pageId: "116719649"
title: "2.8.20. Audit Event Viewer"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-12-07T16:33:01.946Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/116719649/2.8.20.+Audit+Event+Viewer"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["audit"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.20. Audit Event Viewer

**Source.** Verified against the repository code on 2026-12-07 (commit `f42e3cd4`, `dev` line). Search and detail routes, budgets and error codes are unchanged since the first check; the detail response gained geography and device fields (see Result fields).

## When this flow applies

An auditor or administrator searches the audit trail for a time range, filters it, and opens one event to see its details. The viewer is read-only. Every successful read is itself recorded as an audit event (`AUDIT_SEARCH_PERFORMED`, `AUDIT_EVENT_VIEWED`), so QA runs will create audit rows.

Requires `AUDIT.READ`. Searching **all tenants** also requires `AUDIT.CROSS_TENANT.READ` with fresh MFA. Seeing unmasked emails and IP addresses requires `AUDIT.SENSITIVE_DATA.READ` with fresh MFA; without it the data is masked, not refused.

## APIs used

| API | Notes |
| --- | --- |
| `GET /api/v1/audit/events` | Search. `from` and `to` are **required**. Paged (`meta`, plus `meta.searchScope`). Budget 30 per IP and 15 per user per minute. Passive. |
| `GET /api/v1/audit/events/{auditEventId}` | One event with its details. Budget 120 per IP and 60 per user per minute. Passive. |

### Search parameters

| Parameter | Rules |
| --- | --- |
| `from`, `to` | **Required.** ISO 8601 ending in `Z`, inclusive. `to - from` at most **365 days** (`400 / 7005`). `from` earlier than **5 years** ago → `422 / 7007` (archived history, not available online). |
| `tenantId` | Search one tenant. Allowed if the caller has a TENANT `AUDIT.READ` grant for it; a platform-only caller needs `AUDIT.CROSS_TENANT.READ`; another tenant's caller gets `403 / 7004`. |
| `tenantScope=ALL` | Search every tenant. Needs PLATFORM `AUDIT.READ` plus `AUDIT.CROSS_TENANT.READ` with fresh MFA. Can't be combined with `tenantId` (`400 / 0001`). |
| neither | The caller's active tenant if they have a TENANT grant for it, otherwise platform events if they have a PLATFORM grant. A tenant-scoped caller with no active tenant gets `400 / 0001` "tenantId is required when no active tenant is established". "All tenants" is never assumed. |
| `actorId`, `affectedUserId`, `correlationId`, `sessionId`, `resourceId` | Ids, up to 255 characters. `resourceId` requires `resourceType`. |
| `actorType` | `USER`, `SYSTEM`, `SERVICE` |
| `result` | `SUCCESS`, `FAILED`, `DENIED` |
| `eventType`, `eventCategory`, `sourceModule`, `resourceType` | Exact, case-sensitive codes, up to 100 characters `[A-Za-z0-9_.:-]`. |
| `sortDirection` | `ASC` or `DESC` (default) on `occurredAt`. |
| `page`, `limit` | 1-based, `limit` 1–100, default 20. `page × limit` at most 10,000 (`400 / 7005`). |

`regionId` and `branchId` are not accepted yet: region- and branch-scoped grants answer `503 / 2020` until the real tenant hierarchy adapter ships.

### Result fields

Search items: `auditEventId`, `occurredAt`, `eventCategory`, `eventType`, `sourceModule`, `result`, `actor {actorType, actorId?, displayName? (masked)}`, `affectedUser?`, `tenant?` (absent for platform events), `region?`, `branch?`, `resource?`, `correlationId?`, `sessionId?`. Never emails, IPs, changes or metadata.

Detail adds: `schemaVersion`, `changes[] {field, before?, after?}`, `correlation?`, `session?`, `device? {deviceId?, deviceType?, browserName?, browserVersion?, osName?, osVersion?}`, `network {ipAddress? (masked, e.g. 10.25.14.xxx), ipHash?, userAgent?}`, `geo? {country?, region?, city?, source?}`, `failure?`, `metadata?`, and `sensitiveDataRevealed`. Full email, full IP (only for events in the last 90 days) and `ipHash` appear only when `sensitiveDataRevealed` is `true`. `geo` is approximate, derived from the request IP, and is missing when no location was found (a normal case); `geo.source` is the dataset release and may be `null`. Wherever you show `geo`, show the line "IP geolocation by DB-IP" linking to `https://db-ip.com` (see the amendment below). Show `userAgent` and device strings as plain text, never as HTML.

`auditEventId` is **not** a UUID: don't validate it as one. It is non-blank, up to 255 characters, with none of `/ \ ? #`.

## Sequence

```mermaid
sequenceDiagram
  autonumber
  actor A as Auditor
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Pick a date range (up to 365 days) and filters, then Search
  FE->>API: GET /audit/events?from=...Z&to=...Z&page=1&limit=20&sortDirection=DESC[&filters]
  alt 200
    API-->>FE: [{auditEventId, occurredAt, eventType, sourceModule, result, actor, tenant?, resource?, ...}] + meta {page, limit, total, searchScope}
    FE->>FE: Show meta.searchScope (PLATFORM / TENANT / ALL_TENANTS) so the user knows what was searched
  else 400 / 0001
    API-->>FE: Missing from/to, from after to, resourceId without resourceType, tenantScope with tenantId, or no tenant selectable
  else 400 / 7005
    API-->>FE: Range over 365 days or page x limit over 10,000: tighten the range or paging
  else 422 / 7007
    API-->>FE: from is older than 5 years: archived history, not online
  else 403 / 7004
    API-->>FE: That tenant scope is not authorized
  else 403 / 2008
    API-->>FE: No audit permission: hide the viewer
  else 403 / 2009
    API-->>FE: Cross-tenant search needs fresh MFA: step-up (2.8.28), then repeat the search
  else 403 / 7006
    API-->>FE: Audit queries are switched off
  else 429 / 7009
    API-->>FE: Wait Retry-After (15 searches per user per minute)
  else 503 / 7008 or 503 / 2020
    API-->>FE: Audit store or Authorization unavailable, or timed out (10 s): retry
  end

  A->>FE: Open one event
  FE->>API: GET /audit/events/{auditEventId}
  alt 200
    API-->>FE: detail {..., changes[], device?, network, geo?, sensitiveDataRevealed}
    FE->>FE: If sensitiveDataRevealed is false, show masked values as masked, not as errors. If geo is shown, show the DB-IP attribution
  else 404 / 7001
    API-->>FE: Unknown, outside your scope, or past retention (same body for all three)
  else 400 / 0001
    API-->>FE: Id contains / \ ? # or is over 255 characters
  end
```

## Response handling

| Response | Frontend action |
| --- | --- |
| `400 / 0001` | Field messages. See the parameter rules. |
| `400 / 7005` | Range or result window too large. Cap the date picker at 365 days and the paging at 10,000 rows. |
| `403 / 2008` | No `AUDIT.READ` (or no `AUDIT.CROSS_TENANT.READ` for the requested scope). Hide the viewer. |
| `403 / 2009` | Fresh MFA needed for cross-tenant search. Run step-up (2.8.28; 2.8.4 explains when it is needed), then repeat the search. |
| `403 / 7004` | The requested tenant scope isn't authorized for this caller. |
| `403 / 7006` | Audit queries are disabled on this environment. |
| `404 / 7001` | The event is unknown, outside the caller's scope, or past retention. One message for all three. |
| `422 / 7007` | The range reaches into archived history (older than 5 years). Not an empty result; show it as a limit. |
| `429 / 7009` | Wait `Retry-After`. |
| `500 / 0000` | Unexpected failure (also when the store holds duplicate ids). Show the `traceId`. |
| `503 / 2020` | Authorization unavailable, or a REGION/BRANCH-scoped grant (not supported yet). |
| `503 / 7008` | Audit store unavailable, the 10-second query deadline passed, or the access audit couldn't be recorded. Retry. |

## Rules to know

- `from` **and** `to` **are mandatory** and must be UTC with a trailing `Z`. Default the picker to the last 7 or 30 days.

- **Scope is explicit.** The UI should show which scope was searched (`meta.searchScope`) and offer "all tenants" only to users who hold `AUDIT.CROSS_TENANT.READ`.

- **Masking is not an error.** A `200` with `sensitiveDataRevealed: false` is normal for most users.

- **Every read is audited.** Avoid auto-refreshing search results; search on user action only.

- **Detail lookups never widen scope.** A valid id outside the caller's scope is a `404`, identical to an unknown id.

## Request context, session network transitions and GeoIP — approved amendment

> **Info**
>
> **Approved request-context, SESSION\_IP\_CHANGED and GeoIP design —** 2026-10-21

4.1 Source and attribution. DB-IP "IP to City Lite" (CC BY 4.0), monthly MMDB, reduced accuracy. Attribution "IP geolocation by DB-IP" linking https://db-ip.com is required on every page that displays or uses its results (2.8.20 Audit Event Viewer), in THIRD\_PARTY\_NOTICES.md and in the Swagger geo field descriptions.

4.4 Result. country = ISO 3166-1 alpha-2; region\_state = first subdivision's English name; city = English name. Labels are deterministic (English names only). Partial results are kept. network\_context.geo\_source = the dataset release (e.g. "dbip-city-lite-2026-10") when at least one enabled geo field was derived; otherwise null. Get Audit Event exposes it read-only as geo.source. Locations are approximate and never used for security decisions.

3.6 Content. Network context = the new IP, protected as in 2.4, with geography per section 4; request context per section 2. Event-specific metadata, with explicit publish-time validation and read-side registration for this event only (generic metadata rules are not loosened):

- previousIpMasked: string, 1–45 characters; the masked form of the previous IP. Visible to any reader allowed to read the event.

- previousIpHash: string, "<keyVersion>:<64 lower-case hex>", maximum 85 characters (key version 1–20 alphanumeric characters; AUDIT\_IP\_HMAC\_KEY\_VERSION is constrained to that length). It is privileged: projected only under the same disclosure policy as network.ipHash (AUDIT.SENSITIVE\_DATA.READ with fresh MFA, decided through 3.5.2.I3), and returning it counts as a sensitive reveal in the reader's own AUDIT\_EVENT\_VIEWED access event. Registering the key in the metadata allow-list does not expose it to ordinary readers: publish-time validation, read-side registration and privileged field projection are three separate controls.

- firstSeenAt: ISO-8601 UTC; the server's transition-observation time, not proof that this IP was never seen before. The previous full IP is not duplicated. Earlier events may help reconstruct a session's network history, but full-IP recovery depends on retention, disclosure policy and event availability and is not guaranteed.

Location is approximate IP-derived context, not verified physical location. Display attribution on every page displaying/using geo results. Escape UA/provider strings as untrusted text. Missing geo is valid. Do not send X-Geo-\*, X-Session-Id or X-Device-Id as Audit authority. Respect server field omissions; metadata registration does not grant frontend permission.

References: Identity constants [[3.3.2.1. Code Constants]] · Identity I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]] · Audit utilities and GeoIP runbook [[3.4.11.1. Audit Module Utilities]] · Audit Events model [[3.6.10.1. Audit Events]] · Audit configuration [[3.3.11.2. Non-Secret Config]] · Audit Viewer.

## Finding events from other flows

Use the filters `sourceModule`, `eventCategory`, `eventType`, `resourceType`, `resourceId` and `affectedUserId` to build "history" links on other screens. User Management events use `sourceModule=users` and `eventCategory=USER_MANAGEMENT`; resource types are `USER`, `USER_BUSINESS_PROFILE`, `USER_REPORTING_LINE`, `DEPARTMENT`, `DEPARTMENT_ROLE_MAPPING` and `USER_MANAGEMENT_ACTION`.

| Flow | Event types |
| --- | --- |
| Departments (2.8.30) | `DEPARTMENT_CREATED`, `DEPARTMENT_UPDATED`, `DEPARTMENT_ACTIVATED`, `DEPARTMENT_DEACTIVATED`, `DEPARTMENT_ROLE_MAPPING_UPDATED` (one per real replacement), `DEPARTMENT_ROLE_DEFAULT_CHANGED` (one per role whose default moved). A no-op or an idempotent replay writes nothing. |
| Users screen (2.8.13) | `USER_DEACTIVATION_COMPLETED`, `USER_REACTIVATION_COMPLETED`; reporting-line events `USER_REPORTING_LINE_CREATED`, `USER_REPORTING_LINE_ENDED`; profile events `USER_BUSINESS_PROFILE_UPDATED`. Update User also writes Identity's `USER_UPDATED`. |
| Refused changes | `DEPARTMENT_CHANGE_REFUSED` (reasons `SALES_DEPARTMENT_PROTECTED`, `FIXED_SALES_ROLE_MAPPING_PROTECTED`), `USER_REPORTING_LINE_CHANGE_REFUSED` (reasons include `REPORTS_INCOMPATIBLE` for `409 / 3032` and `NO_ELIGIBLE_MANAGER` for `409 / 3033`), `USER_LIFECYCLE_CHANGE_REFUSED` (deactivate and reactivate refusals and failures). These are recorded with result `DENIED` or `FAILED`, so filter `result` to find them. |

The free-text `reasonNote` typed in the Deactivate and Reactivate dialogs is never written to audit.
