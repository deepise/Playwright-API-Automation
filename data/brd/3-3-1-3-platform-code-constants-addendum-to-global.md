---
pageId: "126812163"
title: "3.3.1.3. Platform Code Constants (Addendum to Global)"
spaceKey: "MIDAS"
version: 12
lastModified: "2026-11-26T15:02:35.658Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/126812163/3.3.1.3.+Platform+Code+Constants+Addendum+to+Global"
parentId: "69107713"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.1. Global"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.1.3. Platform Code Constants (Addendum to Global)

> **Info**
>
> Documented 2026-10-23 from the repository (`src/shared/**`, `docs/blueprint/error-codes.md`). This page lists shared constants that exist in code but are not in 3.3.1. Global. This page is the permanent home of shared platform constants and the system error-code catalogue. Source paths are an implementation-session inventory; verification against a named current integration commit remains required. Documentation is not deployment evidence.

# Platform Code Constants

These constants do not vary by environment and are not environment variables. The Global page 3.3.1 lists DEFAULT\_TIMEZONE, DEFAULT\_LOCALE, DEFAULT\_COUNTRY\_CODE, DATE\_TIME\_STORAGE\_STANDARD, SYSTEM\_ACTOR, DEFAULT\_PAGE\_SIZE, MAX\_PAGE\_SIZE, DEFAULT\_SORT\_DIRECTION, AUDIT\_ENABLED, SOFT\_DELETE\_ENABLED, the two HTTP headers and the three audit vocabularies.

* * *

# 1\. Global values missing from 3.3.1

| Constant Name | Value(s) | Source | Description |
| --- | --- | --- | --- |
| `MAX_STORED_ERROR_LENGTH` | `1000` | shared/constants/global-defaults.ts | Longest failure message stored in any error column (last\_error and similar). Longer text is truncated. |
| `DEPLOYED_ENVIRONMENTS` | `dev`, `qa`, `uat`, `prod` | shared/constants/environments.ts | NODE\_ENV values of an Azure-hosted environment. Drives the deployed-only startup checks. |
| `NODE_ENVIRONMENTS` | `local`, `dev`, `qa`, `uat`, `prod`, `test` | shared/constants/environments.ts | Every accepted NODE\_ENV; test is Jest only. |
| `DEFAULT_TEMPLATE_SYNTAX` | open `{{`, close `}}` | shared/utils/template.ts | Placeholder delimiters used by renderTemplate and extractTemplatePlaceholders. |
| `AUDIT_EVENT_CATEGORY` (code values today) | `IDENTITY`, `AUTHORIZATION`, `USER_MANAGEMENT`, `TENANT_MANAGEMENT`, `NOTIFICATION`, `AUDIT` | shared/constants/audit-vocabulary.ts | The closed enum as built in this repository. SALES\_CRM and APPROVAL are specified on 3.3.1 but are in code only on feat/tenant-prospect-approvals, not on the branch this page was written from. |

* * *

# 2\. System error codes (0000 to 0999)

Every API error carries a four-digit appCode. Module codes are owned by each module's constants page (1000s Identity, 2000s Authorization, 3000s User Management, 4000s Tenant Management with 4100 to 4199 delegated to Sales CRM, 5000s Approvals, 6000s Notifications, 7000s Audit). Codes below belong to no module. Source of truth in code: SYSTEM\_APP\_CODES\_BY\_STATUS in src/infrastructure/filters/global-exception.filter.ts; repository catalogue docs/blueprint/error-codes.md.

| Code | HTTP | Meaning |
| --- | --- | --- |
| `0000` | any | Uncategorized or unexpected error; public message for an unexpected failure is always "Unexpected system failure". Also the platform throttler's 429 on a route without its own limit, a bad percent-encoding in the path (400) and an unsupported body charset or encoding (415). |
| `0001` | 400 | Request validation failed; data lists the messages. A malformed JSON body is also 0001. |
| `0002` | 404 | Endpoint not found: no controller matched the route. |
| `0003` | 413 | Request payload too large: over REQUEST\_BODY\_LIMIT or a route's own cap. |
| `0004` | none | Reserved, never returned (superseded platform rate-limit proposal). Never reuse the number. |
| `0005` | 403 | Request refused by the CSRF origin policy on a Web cookie flow (no trusted Origin or Referer evidence, or Fetch Metadata shows a navigation). |

* * *

# 3\. Database and concurrency constants

| Constant Name | Value(s) | Source | Description |
| --- | --- | --- | --- |
| `DEADLOCK_MAX_ATTEMPTS` | `4` | shared/database/deadlock-retry.ts | Attempts of a transaction before a SQL Server rollback propagates. |
| `DEADLOCK_RETRY_BASE_DELAY_MS` | `100` | shared/database/deadlock-retry.ts | Base pause between attempts; attempt n waits up to n times it. |
| `ROW_VERSION_PATTERN` | `^0x[0-9A-F]{16}$` | shared/database/row-version.ts | Well-formed row-version token (8 bytes). Published on HTTP as base64 and as a strong ETag. |
| `LIKE_ESCAPE_CHARACTER` | `\` | shared/database/like-pattern.ts | Escape character of every literal LIKE pattern. |
| `CANONICAL_LOCK_ORDER` | 1.  `INVITEE_EMAIL` (`identity:invitee:`)<br>    <br>2. `USER_SECURITY_GATE` (`identity:security-user:`)<br>    <br>3. `TENANT_LIFECYCLE` (`tenants:lifecycle:`)<br>    <br>4. `TENANT_ORG_STRUCTURE` (`tenants:org-structure:<tenantId>`, Exclusive) - designed 2026-11-24, not yet in code<br>    <br>5. `DEPARTMENT_CATALOGUE` (`user-management:department-catalogue`)<br>    <br>6. `TENANT_METADATA_CATALOGUE` (`tenants:metadata-catalogue`)<br>    <br>7. `REPORTING_HIERARCHY` (`user-management:hierarchy`)<br>    <br>8. `PROTECTED_ADMINISTRATION` (`security:protected-administration`)<br>    <br>9. `AUTHORIZATION_ROLE` (`authorization:protected-role:, authorization:delegation:`)<br>    <br>10. `AUTHORIZATION_ASSIGNMENT` (`authorization:assignment:`)<br>     <br>11. `SALES_CRM_PROSPECT` (`sales-crm:prospect:`)<br>     <br>12. `BANK_REGISTRATION` (`tenants:registration:`)<br>     <br>13. `SALES_CRM_OWNER` (`sales-crm:owner:`)<br>     <br>14. `APPROVAL_REQUEST` (`approvals:request:`)<br>     <br>15. `SALES_CRM_ORGANISATION_DETAILS` (`sales-crm:organisation-details`) | shared/database/lock-order.ts<br>Updated 2026-11-01 to the 14 ranks in src/shared/database/lock-order.ts on feat/active-clients (TENANT\_LIFECYCLE added as 3 by Active Clients slice 1, commit a8a463b; SALES\_CRM\_ORGANISATION\_DETAILS as 14), built and merged into batch-1 (PR #147, commit 41fdd5e, 2026-11-02); GitHub CI not run on the PR; not deployed. The ef6fe20 review noted above predates both.<br>**Amended 2026-11-24 (PO approved; design, not yet built).** TENANT\_ORG\_STRUCTURE is inserted as rank 4, so the order is now 15 ranks and every rank from DEPARTMENT\_CATALOGUE onward moves down by one (5 to 15 as listed). Code (src/shared/database/lock-order.ts and its drift test) changes at build; until then the code order remains the 14 ranks. | The ranked transaction application-lock order from `src/shared/database/lock-order.ts`, reported reviewed at `ef6fe20`. Acquire first to last and sort resources deterministically within each rank. An inversion is a defect; this order is not proof that every SQL deadlock is impossible.<br>Two Authorization locks are outside the canonical order and are not held together with ranked locks: `authorization:role-permission-seed:` and `authorization:super-admin-bootstrap`.<br>The tenant migration runner's lock `tenants:schema-migration:<schema>` (one lock per migration, inside its own transaction on the shared client) is also outside the canonical order because it is never held together with any other lock. Ranks are not renumbered. |
| `PROTECTED_ADMINISTRATION_LOCK` | `security:protected-administration` | shared/security/protected-administration-gate.ts | The single application-lock resource for protected administration. |
| `MAX_SCHEDULED_JOB_NAME_LENGTH` | `100` | shared/jobs/scheduled-job.types.ts | Longest job name (scheduled\_job\_leases.job\_name). |
| `SCHEDULED_JOB_OUTCOME` | `SUCCEEDED`, `FAILED` | shared/jobs/scheduled-job.types.ts | Outcome of a scheduled run, stored in scheduled\_job\_leases.last\_outcome. |
| `IDEMPOTENCY_PURGE_BATCH_SIZE` | `1000` | shared/idempotency/idempotency-ledger.ts | Most expired receipts one retention purge deletes. |
| `RATE_LIMIT_PURGE_BATCH_SIZE` | `5000` | shared/rate-limit/sql-rate-limiter.ts | Most expired counter rows one purge deletes. |

* * *

# 4\. Request preconditions

| Constant Name | Value(s) | Source | Description |
| --- | --- | --- | --- |
| `IDEMPOTENCY_KEY_PATTERN` | `^[A-Za-z0-9._:-]{1,100}$` | shared/request-context/precondition-headers.ts | A well-formed Idempotency-Key. A missing, malformed or repeated key is HTTP 400 / appCode 0001 (PO ruling 2026-11-24); 4201 is only for a missing If-Match. |

* * *

# 5\. Contact and client metadata vocabularies

| Constant Name | Value(s) | Source | Description |
| --- | --- | --- | --- |
| `PHONE_COUNTRY_CODE_PATTERN` | `^\+[1-9][0-9]{0,2}$` | shared/contact/phone-number.ts | Calling code as submitted: plus sign and 1 to 3 digits, no leading zero. |
| `PHONE_NATIONAL_NUMBER_PATTERN` | `^[0-9]{4,14}$` | shared/contact/phone-number.ts | National number as submitted: 4 to 14 ASCII digits, no formatting. |
| `PHONE_E164_MAX_DIGITS` | `15` | shared/contact/phone-number.ts | Most digits an E.164 number has, calling code included. |
| `PHONE_NUMBER_PROBLEM` | `MALFORMED_COUNTRY_CODE`, `MALFORMED_NATIONAL_NUMBER`, `TOO_LONG`, `UNKNOWN_CALLING_CODE` | shared/contact/phone-number.ts | Why a submitted phone number was refused; each is a 400 / 0001 input error. |
| `USER_AGENT_DEVICE_TYPE` | `DESKTOP`, `MOBILE`, `TABLET`, `OTHER`, `UNKNOWN` | shared/request-context/user-agent.ts | Device classes parseUserAgent can return. |
| `USER_AGENT_PLATFORM_TYPE` | `WEB`, `IOS`, `ANDROID`, `UNKNOWN` | shared/request-context/user-agent.ts | Client platforms parseUserAgent can return. |

## Canonical ownership and branch reconciliation —

System application codes 0000–0999 are owned here; the currently catalogued allocations are 0000–0005, including reserved 0004. Module pages reference the shared codes and do not redefine or reuse them. The repository counterpart is `docs/blueprint/error-codes.md`, with executable mappings in the global exception filter. Preserve exact HTTP mappings and registered messages; no code is allocated or renumbered by this decision.

The six-category enum listed from the older review branch remains a branch snapshot, not a replacement for approved integrated contracts. The canonical lock-order row above is now reconciled to the implementation-session review of ef6fe20, including all 12 ranks and the two standalone locks. 3.5.0 [[3.5.0. API Implementation Status Index]] records the Tenant/Sales CRM/Approvals merge through PR #128 into feat/user-management. Recheck the exact integration commit and this implementation branch before claiming SALES\_CRM or APPROVAL is absent. The approved vocabulary includes SALES\_CRM and APPROVAL; do not remove them or allocate aliases to accommodate an older branch. The expanded lock order includes the tenant metadata/prospect/approval resources from the approved module contracts; a lock order reduces inversion risk and is not proof that all deadlocks are impossible.

Documentation reconciliation recorded on 2026-10-26

## Active Clients addendum: lock-order step TENANT\_LIFECYCLE and error 4002 - built and merged into batch-1 (PR #147, commit 41fdd5e, 2026-11-02); GitHub CI not run on the PR; not deployed

**Built and merged into batch-1 (PR #147, commit 41fdd5e, 2026-11-02); GitHub CI not run on the PR; not deployed.** Slice 1 (commit a8a463b) built the lifecycle lock and 3.5.4.I2; slice 2 (commits d54af62 and 84590bd) built the tenant access gate and the first use of 4002; slice 3 (0040c56) and slice 4 (commit 75d900b) take the lock in the bank first user and client routes. Source: docs/decisions/2026-11-01-active-clients.md (A20, A22 and the slice build logs); ADR-0065; src/shared/database/lock-order.ts, src/modules/tenants/domain/tenant-locks.ts. Numbering note: the design called this step 2a so the published list would not be renumbered; as built it is item 3 of CANONICAL\_LOCK\_ORDER and every later step moved down by one (the order is in the first row of section 3 above, 15 ranks after the 2026-11-24 amendment). The name 2a survives only in older record text and in a code comment.

### Canonical lock step 3: TENANT\_LIFECYCLE (built)

The step TENANT\_LIFECYCLE with resource name tenants:lifecycle:<tenantId> (lower-cased id, Exclusive; helper tenantLifecycleLock in src/modules/tenants/domain/tenant-locks.ts) sits immediately after USER\_SECURITY\_GATE (sorted user gates) and before TENANT\_ORG\_STRUCTURE (rank 4, added 2026-11-24) and DEPARTMENT\_CATALOGUE. It serialises one bank's lifecycle changes (activate, deactivate, restore) and the writers that need the bank operational. Current numbering (amended 2026-11-24): 1 invitee email, 2 user security gates, 3 tenant lifecycle, 4 tenants:org-structure:<tenantId> (TENANT\_ORG\_STRUCTURE), 5 Department catalogue, 6 tenant metadata catalogue, 7 reporting hierarchy, 8 protected administration, 9 Authorization role locks, 10 assignment locks, 11 sales-crm:prospect:<id>, 12 tenants:registration:<sha256>, 13 sales-crm:owner:<id>, 14 approvals:request:<id>, 15 sales-crm:organisation-details. Taken inside TENANT\_OPERATIONAL\_STATUS\_PORT.lockActive and by the Tenant Management lifecycle service.

| Flow | Acquisition order |
| --- | --- |
| Invite / Resend HR Admin | Identity: invitee email (1), invitee user gate (2) then tenant lifecycle (3, through TENANT\_OPERATIONAL\_STATUS\_PORT.lockActive) then Authorization role locks (9), assignment lock (10) then Sales CRM prospect gate (11): re-read the owner and refuse (rollback) if it is no longer the caller |
| Confirm Payment | Discover the tenant id by an unlocked read, then the actor gate (2), tenant lifecycle (3), then the existing gates (11, 12). As built in slice 1 the actor gate is taken before the lifecycle lock, as the canonical order requires. |
| Edit Client | Caller gate (2), tenant lifecycle (3), metadata catalogue Shared (6), prospect gate (11), registration reservation (12) |
| Deactivate / Restore Client | Caller gate (2), tenant lifecycle (3), prospect gate (11) |
| Create/Update Region and Branch, Apply Import (3.5.4.15-.18, .20) | Tenant lifecycle (3), org structure (4). The org-structure lock is always taken by these routes (decisions page BA9, page 154107905), even when the plan holds only TENANT scopes. |
| Send Bank User Invitation 3.5.1.32, Send Bulk Bank User Invitations 3.5.1.34, Update Bank User Access 3.5.2.30 | Invitee email (1), user gates (2), tenant lifecycle (3), org structure (4), role locks (9), assignment lock (10). The org-structure lock is always taken by these routes (decisions page BA9, page 154107905), even when the plan holds only TENANT scopes. |
| Reads | No locks; one snapshot-read statement for list items and total |

The invitation flow verifies the owner after Identity's locks (not before) because Sales' prospect gate is step 11 and Identity's locks are 1, 2, 9 and 10; the owner check before the transaction is advisory only. Verify Activation MFA also takes the bank lifecycle lock (3) after the invitee gate (2) and before the Department catalogue (5) and Authorization (9, 10) (slice 2).

### Canonical lock step 4: TENANT\_ORG\_STRUCTURE (designed 2026-11-24, not built)

The step TENANT\_ORG\_STRUCTURE with resource name tenants:org-structure:<tenantId> (Exclusive) is rank 4. Rationale: the lock is per bank; it sits after TENANT\_LIFECYCLE because ACTIVE is checked under that lock, and before the Authorization role and assignment locks (9, 10) because the bank user invitation and access routes take it first. Code (src/shared/database/lock-order.ts and its drift test) changes at build; this page leads the code until then. Approved by the PO 2026-11-24.

### Error 4002 (TenantSuspendedException, 403): first use (built)

4002 means the bank is not ACTIVE (organisation\_status PROSPECT or INACTIVE). Message as built: "Access to this organisation is currently disabled." (fixed; no tenant id, no state name). Its earlier wording, thrown by a future Tenant Resolver, is superseded: the tenant access gate is its first use. The gate is AccessTokenGuard step 3b (after Validate Authenticated Session), applies to an EXTERNAL role holder, and covers every route except those marked @AllowInactiveTenant (Logout Current Session, 3.5.1.5). If the gate cannot determine the answer it fails closed with 503 / 1073, never an allow and never a misleading 4002. Login answers the generic 401 / 1001 (internal reason TENANT\_INACTIVE, never counting toward lockout); Verify Login MFA 401 / 1007; Refresh Access Token 401 / 1017; Validate Invitation and Accept Invitation 400 / 1040; Verify Activation MFA 400 / 1046 (the full per-step table is in the Active Clients decision record, A20). 4001 is not used by this feature. Status: built and merged into batch-1 (PR #147, commit 41fdd5e, 2026-11-02); GitHub CI not run on the PR; not deployed (slices 1 and 2). See also 3.3.12.6 for Sales CRM codes 4125 to 4129; this page keeps that pointer rather than carrying rows for them.
