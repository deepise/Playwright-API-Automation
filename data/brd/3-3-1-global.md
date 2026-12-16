---
pageId: "69107713"
title: "3.3.1. Global"
spaceKey: "MIDAS"
version: 13
lastModified: "2026-10-26T03:57:45.222Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/69107713/3.3.1.+Global"
parentId: "68845569"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.3. Configuration"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.1. Global

**Contract reconciliation —** 2026-10-11

|  |
| --- |

* * *

# Shared / Global Code Constants

These are constants that can be reused by multiple modules and do **not vary by environment**.

These should live in shared code such as:

```
src/shared/constants/
```

or equivalent.

They should **not** be environment variables.

| Constant Name | Value | Used By | Description |
| --- | --- | --- | --- |
| `DEFAULT_TIMEZONE` | `UTC` | All modules | Standard backend timezone for persistence and processing |
| `DEFAULT_LOCALE` | `en-IN` | Shared/UI-facing modules | Default locale where no user preference exists |
| `DEFAULT_COUNTRY_CODE` | `IN` | Shared modules | Default ISO country context where applicable |
| `DATE_TIME_STORAGE_STANDARD` | `UTC` | All modules | Enforces UTC storage for timestamps |
| `HTTP_HEADER_CORRELATION_ID` | `X-Correlation-Id` | All modules | Standard correlation header used across requests |
| `HTTP_HEADER_REQUEST_ID` | `X-Request-Id` | All modules | Request trace identifier |
| `SYSTEM_ACTOR` | `SYSTEM` | All modules | Standard actor value for system-generated operations |
| `DEFAULT_PAGE_SIZE` | `20` | All query modules | Default pagination size |
| `MAX_PAGE_SIZE` | `100` | All query modules | Maximum allowed pagination size |
| `DEFAULT_SORT_DIRECTION` | `DESC` | All query modules | Standard default sort direction |
| `AUDIT_ENABLED` | `true` | All business/security modules | Indicates audit integration is part of the platform baseline |
| `SOFT_DELETE_ENABLED` | `true` | Shared persistence patterns | Indicates entities requiring history should generally avoid physical deletion |
| `AUDIT_EVENT_CATEGORY` | `IDENTITY`, `AUTHORIZATION`, `USER_MANAGEMENT`, `TENANT_MANAGEMENT`, `NOTIFICATION`, `AUDIT`, etc. | All auditable modules | Identifies the module/domain responsible for generating the audit event |
| `AUDIT_EVENT_RESULT` | `SUCCESS`, `FAILED`, `DENIED` | All auditable modules | Standardized result/outcome of an audited operation |
| `AUDIT_ACTOR_TYPE` | `USER`, `SYSTEM`, `SERVICE` | All auditable modules | Identifies the type of actor that initiated the audited operation |

* * *

Below are some examples of how to use those constants int eh code and what are the meaning of them.

## `AUDIT_EVENT_CATEGORY`, `AUDIT_EVENT_RESULT`, `AUDIT_ACTOR_TYPE`

The easiest way to think about Audit Events is that there are **two levels**: the shared layer defines *how audit events look and the common vocabulary around them*; each business module defines *which events that module can generate*.

For example, `/shared/constants` can contain:

`AUDIT_EVENT_CATEGORY`

`AUDIT_EVENT_RESULT`

`AUDIT_ACTOR_TYPE`

So we might have code conceptually like:

```
export const AUDIT_EVENT_CATEGORY = {
  IDENTITY: 'IDENTITY',
  AUTHORIZATION: 'AUTHORIZATION',
  USER_MANAGEMENT: 'USER_MANAGEMENT',
  TENANT_MANAGEMENT: 'TENANT_MANAGEMENT',
} as const;

export const AUDIT_EVENT_RESULT = {
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
  DENIED: 'DENIED',
} as const;

export const AUDIT_ACTOR_TYPE = {
  USER: 'USER',
  SYSTEM: 'SYSTEM',
  SERVICE: 'SERVICE',
} as const;
```

These are genuinely **global** because Identity, AUTHORIZATION, Tenant Management, User Management, and future modules all use the same definitions.

**Then Identity owns its event types**

Inside the Identity module:

```
/modules/identity/constants/
    audit-event-type.constants.ts
```

we define:

```
export const IDENTITY_AUDIT_EVENT_TYPE = {
  LOGIN_ATTEMPTED: 'LOGIN_ATTEMPTED',
  LOGIN_SUCCEEDED: 'LOGIN_SUCCEEDED',
  LOGIN_FAILED: 'LOGIN_FAILED',

  LOGOUT: 'LOGOUT',

  MFA_CHALLENGE_CREATED: 'MFA_CHALLENGE_CREATED',
  MFA_VERIFIED: 'MFA_VERIFIED',
  MFA_FAILED: 'MFA_FAILED',

  PASSWORD_CHANGED: 'PASSWORD_CHANGED',
  PASSWORD_RESET_REQUESTED: 'PASSWORD_RESET_REQUESTED',
  PASSWORD_RESET_COMPLETED: 'PASSWORD_RESET_COMPLETED',

  DEVICE_REGISTERED: 'DEVICE_REGISTERED',
  DEVICE_REVOKED: 'DEVICE_REVOKED',

  SESSION_CREATED: 'SESSION_CREATED',
  SESSION_REVOKED: 'SESSION_REVOKED',

  REFRESH_TOKEN_REUSE_DETECTED: 'REFRESH_TOKEN_REUSE_DETECTED',
} as const;
```

Then our audit infrastructure combines:

```
Category                     Event Type
   ↓                             ↓

IDENTITY          +       LOGIN_SUCCEEDED

                  ↓

       IDENTITY.LOGIN_SUCCEEDED
```

And an audit document in Cosmos could eventually contain something conceptually like:

```json
{
  "eventType": "IDENTITY.LOGIN_SUCCEEDED",
  "category": "IDENTITY",
  "result": "SUCCESS",
  "actorType": "USER",
  "userId": "...",
  "tenantId": "...",
  "sessionId": "...",
  "deviceId": "...",
  "ipAddress": "...",
  "correlationId": "...",
  "occurredAt": "..."
}
```

When we later build AUTHORIZATION, AUTHORIZATION defines its own events:

```
export const AUTHORIZATION_AUDIT_EVENT_TYPE = {
  ROLE_CREATED: 'ROLE_CREATED',
  ROLE_UPDATED: 'ROLE_UPDATED',
  ROLE_DELETED: 'ROLE_DELETED',
  ROLE_ASSIGNED: 'ROLE_ASSIGNED',
  ROLE_UNASSIGNED: 'ROLE_UNASSIGNED',
  PERMISSION_GRANTED: 'PERMISSION_GRANTED',
  PERMISSION_REVOKED: 'PERMISSION_REVOKED',
} as const;
```

which produces:

```
AUTHORIZATION.ROLE_CREATED
AUTHORIZATION.ROLE_ASSIGNED
AUTHORIZATION.PERMISSION_GRANTED
AUTHORIZATION.PERMISSION_REVOKED
```

And Tenant Management could later have:

```
TENANT_MANAGEMENT.TENANT_CREATED
TENANT_MANAGEMENT.TENANT_ACTIVATED
TENANT_MANAGEMENT.TENANT_SUSPENDED
TENANT_MANAGEMENT.TENANT_DEACTIVATED
```

**So where does everything live?**

Conceptually:

```
src/
│
├── shared/
│   └── constants/
│       ├── audit-event-category.constants.ts
│       ├── audit-event-result.constants.ts
│       └── audit-actor-type.constants.ts
│
└── modules/
    │
    ├── identity/
    │   └── constants/
    │       └── identity-audit-event-type.constants.ts
    │
    ├── authorization/
    │   └── constants/
    │       └── authorization-audit-event-type.constants.ts
    │
    ├── tenant-management/
    │   └── constants/
    │       └── tenant-audit-event-type.constants.ts
    │
    └── user-management/
        └── constants/
            └── user-management-audit-event-type.constants.ts
```

So the rule for our architecture can be:

> **Shared constants define the audit vocabulary and contract. Each module owns the audit event types representing actions within that module.**

That fits the modular-monolith approach particularly well.

* * *

## `AUDIT_EVENT_RESULT`

| Code | Description |
| --- | --- |
| `SUCCESS` | The requested operation or security action completed successfully |
| `FAILED` | The operation was attempted but could not be completed because of a validation, authentication, processing, or system failure. The operation was allowed to be attempted, but something went wrong. Example: `IDENTITY.LOGIN_FAILED` because credentials were invalid. |
| `DENIED` | The operation was intentionally prevented because the actor was not permitted to perform it or a security/policy rule blocked it. The platform deliberately refused the operation. Example: a user tries an action without the required permission, resulting in `AUTHORIZATION.ACCESS_DENIED`. |

* * *

## `AUDIT_ACTOR_TYPE`

| Code | Description |
| --- | --- |
| `USER` | The audited operation was initiated by an authenticated human user of the platform |
| `SYSTEM` | The audited operation was initiated automatically by the platform itself without a direct user action |
| `SERVICE` | The audited operation was initiated by an application service, integration, background worker, or other machine-to-machine process acting with its own service identity |

A few examples make the distinction clearer:

| Scenario | Actor Type |
| --- | --- |
| User changes their password | `USER` |
| Bank HR Admin invites another user | `USER` |
| Super Admin suspends an account | `USER` |
| Platform automatically expires a session | `SYSTEM` |
| Scheduled cleanup expires old invitations | `SYSTEM` |
| Security rule automatically revokes a compromised token family | `SYSTEM` |
| Background worker processes an operation using its service identity | `SERVICE` |
| Another internal service calls an API using service credentials | `SERVICE` |
| External integration calls the platform using an authorized service identity | `SERVICE` |

So our Global Constant remains:

```
AUDIT_ACTOR_TYPE
----------------
USER
SYSTEM
SERVICE
```

The key distinction between `SYSTEM` and `SERVICE` is that `SYSTEM` **represents platform-initiated behavior without a separate service identity**, whereas `SERVICE` **represents a machine/application actor that has an identifiable service identity**.

This also works well with our existing `SYSTEM_ACTOR = SYSTEM` global constant.

## Notifications producer event registration

`NOTIFICATION_CANCELLATION_DENIED` is a Notifications-owned producer event using shared category `NOTIFICATION` and result `DENIED`. Register it in the producer-event validation catalogue and Notifications event constants. It is not added to Audit-owned `AUDIT_EVENT_TYPE`, whose scope remains Audit self-events. The Publish Audit Event contract [[3.5.10.3. Publish Audit Event]] defines its safe mapping; 3.5.9.0 [[3.5.9.0. Notifications Contract Decisions]] records durable refusal behavior. No new global category/result or document schema is introduced.

## Prospect/Approval shared Audit vocabulary — 18 October 2026

Add AUDIT\_EVENT\_CATEGORY values SALES\_CRM and APPROVAL to the central closed enum and validator before publishing these events. Retain TENANT\_MANAGEMENT and all existing registered values. Register resource types TENANT, SALES\_PROSPECT, APPROVAL\_REQUEST, REFERENCE\_ENTRY, BANK\_TIER\_SCHEME. New source-module producer IDs are explicitly tenants, sales-crm and approvals; preserve existing producer IDs/case. These are proposed new code registrations in the approved design, not evidence of a repository change.

## Platform catalogue ownership —

This page remains the shared design overview. Keep these child pages separate and canonical; link rather than copy their evolving catalogues.

- 3.3.1.1 Platform Non-Secret Config [[3.3.1.1. Platform Non-Secret Config]]

- 3.3.1.2 Platform Secret Config [[3.3.1.2. Platform Secret Config]]

- 3.3.1.3 Platform Code Constants — permanent shared system-error catalogue [[3.3.1.3. Platform Code Constants (Addendum to Global)]]
