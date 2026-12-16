---
pageId: "116883487"
title: "3.3.4.1. User Management Code Constants"
spaceKey: "MIDAS"
version: 15
lastModified: "2026-12-01T15:17:37.171Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/116883487/3.3.4.1.+User+Management+Code+Constants"
parentId: "112623618"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.4. User Management Constants & Configuration"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.4.1. User Management Code Constants

**Table of Contents**

noted133f5ff0656panel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** Error codes: adds 3029, 3030 and 3031; redefines 3024 as "No eligible recipient for the direct reports"; extends 3027; 3025 stays allocated and unused in Release 1. See "Release 1 error codes" at the end of this page. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index); not built.

> **Info**
>
> **Amendment 2026-12-01 (Jira IB-29), PO-approved 2026-12-01 (docs/decisions/2026-12-01-role-change-refusals.md).** Adds 3032 and 3033 for Update User and List User Edit Options, and narrows 3023 (see "Release 1 error codes" at the end of this page). Implementation status: see 3.5.0 API Implementation Status Index (built locally on fix/ib-10-login-lockout-threshold; not pushed or deployed). Audit: both refusals are audited by Update User as USER\_REPORTING\_LINE\_CHANGE\_REFUSED with the new closed reasons REPORTS\_INCOMPATIBLE (3032) and NO\_ELIGIBLE\_MANAGER (3033); the audit reasons were added on 2026-12-01 and are PO-approved 2026-12-01.

> **Info**
>
> Create-user and Department design approved on 2026-10-17

## 1\. Stable vocabulary

| Constant | Values / meaning |
| --- | --- |
| USER\_MANAGEMENT\_POSITION | PLATFORM\_ADMIN, SALES\_HEAD, SALES\_MANAGER, SALES\_EXECUTIVE; nullable position for non-Sales internal profiles |
| DEPARTMENT\_STATUS | ACTIVE, INACTIVE |
| DEPARTMENT\_ROLE\_MAPPING\_STATUS | ACTIVE, INACTIVE |
| SYSTEM\_DEPARTMENT\_CODE | SALES, HR, TECHNOLOGY, EXECUTIVE\_OFFICE, BANKING\_OPERATIONS, AUDIT\_COMPLIANCE, PLATFORM\_SUPPORT |
| DEPARTMENT\_SELECTION\_POLICY | FIXED\_SALES / ROLE\_APPLICABLE; departments are metadata rows, not an enum limiting future departments |
| USER\_REPORTING\_LINE\_STATUS | PENDING, ACTIVE, ENDED |
| USER\_REPORTING\_LINE\_SOURCE | INVITATION, ADMIN\_CHANGE, BOOTSTRAP |
| USER\_REPORTING\_LINE\_END\_REASON | SUPERSEDED, INVITATION\_REVOKED, USER\_DEACTIVATED, MANAGER\_DEACTIVATED, SECURITY\_POLICY |
| FIXED\_SALES\_ROLE\_CODES | SALES\_HEAD, SALES\_MANAGER, SALES\_EXECUTIVE |
| DEPARTMENT\_CATALOGUE\_LOCK | user-management:department-catalogue |

## 2\. Actor and department policy

- Departments are a shared metadata catalogue owned by User Management. A department never grants permissions, tenant access or reporting authority. An authoritative role-to-department mapping controls permitted new selections.

- SALES\_HEAD, SALES\_MANAGER and SALES\_EXECUTIVE have fixed SALES placement, automatically selected and read-only. Their mapping to active SALES is invariant and cannot be removed, moved, made inactive or made non-default by catalogue management.

- Other roles can have multiple eligible departments and at most one active default. A multi-role bank user chooses one primary department from the union of departments permitted by the selected roles. Conflicting distinct Sales-position roles in one invitation remain refused.

- Existing assignments are retained after department/mapping deactivation; they are not silently moved. New invitations and activation require current eligibility. No automatic reparenting or grant changes occur.

- Super Admin catalogue administration requires a current effective explicit PLATFORM SUPER\_ADMIN assignment and the documented PLATFORM permission, checked through Authorization-owned policy; no role flag in the token is authority. Writes also require fresh Identity MFA.

- Tenant-specific employment and department membership is a separate future model. Do not put bank departments in a global Sales profile or add department\_id to Identity users. Bank invitations requiring unavailable Tenant Management still fail closed.

- Open Add User only when current capabilities and business actor policy allow USER.INVITE. Sales Executives never see or execute Add User, including bank HR invitations.

- Load assignable roles through 3.5.2.28; exclude SUPER\_ADMIN for every actor. Super Admin sees eligible active remaining roles; Head sees Manager/Executive in their authorized branch; Manager sees Executive; Bank HR sees eligible tenant roles in their own bank.

- On role selection load 3.5.3.11 eligible departments. Fixed Sales is selected read-only. For applicable internal Sales roles, load 3.5.3.2 eligible reporting managers based on invitee target role, never a generic directory.

- Submit the existing POST /identity/invitations. First/last names and countryCode/mobileNumber are required; middleName optional. departmentId is required for ordinary invitations, including read-only SALES; reportingManagerUserId follows the existing flexible parent policy.

- The server checks all role/scope/department/hierarchy choices inside the shared SQL unit of work. Identity owns account/invitation; User Management owns business profile/reporting; Authorization owns pending grants; Notifications and Audit accept durable work in that same unit of work. Provider I/O is after commit.

- Accept/activation revalidate department and reporting placement; inactive metadata never grants stale access. The explicitly reset fresh baseline has no legacy invitation backfill. Any retained environment requires its own forward-migration/compatibility plan; never fabricate phone numbers or departments.

## 3\. Errors

New User Management codes 3013–3021 below are approved design allocations. Repository-wide registration/collision verification is mandatory before exposing a route. If occupied, report the collision and reconcile the shared catalogue; do not silently renumber. Existing global/Identity/Authorization messages retain their central meanings; 0003 uses the existing central filter wording if it differs from the descriptive label here.

| Code | HTTP | Public meaning |
| --- | --- | --- |
| 3013 | 404 | Department not found |
| 3014 | 409 | Department code already exists |
| 3015 | 422 | Department is not eligible |
| 3016 | 412 | Department configuration changed; fetch current representation and retry |
| 3017 | 428 | Required User Management request precondition is missing |
| 3018 | 409 | Department policy prevents this change |
| 3019 | 503 | Department management temporarily unavailable |
| 3020 | 429 | Department management rate limit exceeded |
| 3021 | 409 | Idempotency key reused for a different request |

Existing 3010 directory unavailable, 3011 directory rate limit and 3012 reporting manager ineligible retain their meanings.

## 4\. Permission definitions

| Permission | Default seed / assurance |
| --- | --- |
| USER\_MANAGEMENT.DEPARTMENT.READ | SUPER\_ADMIN only, explicit PLATFORM; read, no fresh MFA |
| USER\_MANAGEMENT.DEPARTMENT.CREATE | SUPER\_ADMIN only, explicit PLATFORM; fresh MFA required |
| USER\_MANAGEMENT.DEPARTMENT.UPDATE | SUPER\_ADMIN only, explicit PLATFORM; fresh MFA required |
| USER\_MANAGEMENT.DEPARTMENT\_MAPPING.UPDATE | SUPER\_ADMIN only, explicit PLATFORM; fresh MFA required |

A grant alone does not waive the Super Admin catalogue-administration policy. Discovery uses USER.INVITE plus delegation policy instead of catalogue-read privilege.

## 5\. Audit events

Implementation evidence (2026-10-27

## Final refusal Audit amendment v2 —

**Approved development contract; implementation amendment NOT STARTED / NOT VERIFIED by this publication.** This v2 amendment supersedes the earlier provisional refusal amendment on this page. No public appCode, HTTP API count or exposure changes. Existing implementation status is retained; it does not establish implementation of this amendment. Source paths and code-reading assertions are supplied by the implementation session, not independently checked or executed here. Planned tests remain NOT RUN until evidence is recorded.

### A. Refusal ownership and endpoint policy

A1. The module that EVALUATES a rule is not necessarily the module that OWNS its refusal event. Ownership follows the typed internal outcome, never the public appCode. Public responses are unchanged; no new public appCode.

A2. Authorization owns Update User's genuine permission denials and step-up requirements: ACCESS\_DENIED or STEP\_UP\_MFA\_REQUIRED, DENIED, recorded durably outside the rolled-back business transaction through an explicit Authorization-owned refusal-recording step that Update User calls after rollback. User Management never duplicates them.

A3. User Management owns OUTSIDE\_AUTHORITY, MANAGER\_OUTSIDE\_AUTHORITY, PROTECTED\_TARGET and ROLE\_UNAVAILABLE (including a non-Sales position), even when Authorization supplies the typed decision, plus MANAGER\_NOT\_ELIGIBLE. Authorization records no ACCESS\_DENIED for them.

A4. One refusal produces exactly one owning event. Never both an Authorization event and a User Management event, and never both STEP\_UP\_MFA\_REQUIRED and ROLE\_ASSIGNED/DENIED for one refusal.

A5. Update User NOT\_PERMITTED -> Authorization ACCESS\_DENIED failure.reasonCode:

\- the actual safe Authorization deny reason when the typed outcome carries it;

\- PERMISSION\_MISSING only where that is established;

\- the internal Audit reason NOT\_PERMITTED only where the existing outcome has genuinely lost that detail (the collapsed Update User outcome). Public 403/2008 unchanged. NOT\_PERMITTED is registered in the Authorization-owned Audit reason catalogue and allowed for authorization:ACCESS\_DENIED only. It is an internal Audit reason, not a public appCode.

A6. Purity: the I2/I3 contracts and the shared validator publish nothing (separate rule from endpoint audit policy).

A7. Edit Options (GET): explicit endpoint-specific coverage exception. No refusal Audit events from Edit Options in this slice. This is an endpoint decision, not a consequence of GET semantics or of I2/I3 purity (read endpoints can have Audit side effects).

### B. USER\_REPORTING\_LINE\_CHANGE\_REFUSED

| Field | Required value |
| --- | --- |
| sourceModule / category / result | `users / USER_MANAGEMENT / DENIED` |
| resource | `USER`; resourceId equals affectedUserId, both the real target user ID |
| actor | Explicit caller through userAuditActor |
| metadata | Optional proposedManagerUserId, UUID\_ID; no primaryRoleChangeRequested or other keys |
| failure.reasonCode | Exactly one of the seven closed USER\_REPORTING\_LINE\_REFUSAL\_REASON values below |

| Typed outcome | Internal reason / unchanged public response |
| --- | --- |
| Target outside caller downline | `OUTSIDE_AUTHORITY`; 403/2008 or undisclosing 404/3001 |
| Simulation: manager outside authority | `MANAGER_OUTSIDE_AUTHORITY`; 403/2008 |
| Protected target, including primary-role port | `PROTECTED_TARGET`; 403/2008 |
| Unassignable role or non-Sales position | `ROLE_UNAVAILABLE`; 403/2008 |
| Simulation manager ineligible / invitation NOT\_ELIGIBLE | `MANAGER_NOT_ELIGIBLE`; existing 403/3012, subject to durable target identity condition |
| Direct reports cannot follow the new role (409/3032; added 2026-12-01, Jira IB-29) | `REPORTS_INCOMPATIBLE`; 409/3032 |
| No eligible reporting manager for the new role (409/3033; added 2026-12-01, Jira IB-29) | `NO_ELIGIBLE_MANAGER`; 409/3033 |

The 404/3001 OUTSIDE\_AUTHORITY outcome is audited with the same reason and the public response stays undisclosing. Genuine unknown-user outcomes are not audited as OUTSIDE\_AUTHORITY. Only approved identifiers are recorded; no foreign profile/contact data is loaded to enrich the event. Not audited by this event: MANAGER\_REQUIRED, POSITION\_CONFLICT, 3022, 3023, 3026 (deferred to a general user-management refusal contract), TARGET\_NOT\_FOUND, outages. For these new User Management refusals, do not publish existing successful-transition event types with FAILED. Existing registered Authorization FAILED producers keep their documented contracts. primaryRoleChangeRequested is not a metadata key. Publication: from UserUpdateService.update's catch block after rollback, via the existing durable refusal-publication policy (no refused business unit of work is passed; an awaited independent durable-acceptance attempt, best-effort as to outcome; a publish failure is logged with event type and reason only and never masks the refusal). Invitations: published only when the target identity existed durably before the refused transaction (for example a reused invited identity). A user ID allocated inside the rolled-back transaction does not qualify; no ID is invented and no email replaces it. New-invitee placement refusals are EXCLUDED from this event in this slice. Identity may invoke the User Management refusal publisher after rollback; the event stays sourceModule users / USER\_MANAGEMENT; ownership does not move to Identity. Successful reporting-line events keep resourceType USER\_REPORTING\_LINE and the real line ID.

USER\_REPORTING\_LINE\_REFUSAL\_REASON contains exactly the seven symbolic values in the table (REPORTS\_INCOMPATIBLE and NO\_ELIGIBLE\_MANAGER added 2026-12-01, Jira IB-29, PO-approved 2026-12-01). The publisher may use its own independent persistence boundary for the Audit outbox; “no unit of work” never means that the failed business transaction is reused or durable acceptance is skipped. No fire-and-forget publication. A logged publication failure is an Audit gap, not an accepted event; it preserves the original refusal.

### C. DEPARTMENT\_CHANGE\_REFUSED

| Field | Required value |
| --- | --- |
| sourceModule / category / result | `users / USER_MANAGEMENT / DENIED` |
| resource | `DEPARTMENT`; resourceId is the real parent Department ID |
| actor / affected user | Explicit caller; no affectedUserId |
| metadata | No metadata keys |
| failure.reasonCode | Closed reasons: `SALES_DEPARTMENT_PROTECTED`, `FIXED_SALES_ROLE_MAPPING_PROTECTED` |

Deactivate Sales Department -> SALES\_DEPARTMENT\_PROTECTED fixed Sales role mapped outside Sales / as non-default -> FIXED\_SALES\_ROLE\_MAPPING\_PROTECTED active fixed Sales role omitted from Sales' mappings -> FIXED\_SALES\_ROLE\_MAPPING\_PROTECTED Operational diagnostics only (structured, redacted; no raw payloads, request bodies or Idempotency-Key values): 3014, 3016, 3013, 3021, DEFAULT\_ON\_INACTIVE\_DEPARTMENT (routine state validation), routine 0001 such as an inactive role. A 0001 refusal because the actor lacks delegation/assignment authority is a policy denial and follows section A. 3018 is never classified by its code alone.

Apply this event only to the three typed protected-rule conditions above, with the actual parent Department ID. Ordinary catalogue validation on other routes does not become an auditable refusal merely because it shares appCode 3018. New events follow the approved independent refusal-publication boundary and failure-preserves-refusal policy.

The Edit Options exception excludes refusal Audit events from that endpoint; it does not suppress independent Identity session-network observations or other already-approved infrastructure events. Pure I2/I3/validator calls publish no events themselves. Count refusal ownership using matching event types and correlation, not by assuming an HTTP request produces no Audit activity.

The remaining conditions are implementation evidence: preserve actual surviving deny detail, prove T13 before deferral, and implement/test all closed publish/projection registrations. Update User QA contains T1–T16 [[6.1.6.3.17. Update User Detailed Test Cases]].

- Existing USER\_BUSINESS\_PROFILE\_CREATED/UPDATED and USER\_REPORTING\_LINE\_CREATED/ACTIVATED/ENDED remain.

- Add DEPARTMENT\_CREATED, DEPARTMENT\_UPDATED, DEPARTMENT\_ACTIVATED, DEPARTMENT\_DEACTIVATED.

- Add DEPARTMENT\_ROLE\_MAPPING\_CREATED, DEPARTMENT\_ROLE\_MAPPING\_UPDATED, DEPARTMENT\_ROLE\_MAPPING\_ACTIVATED, DEPARTMENT\_ROLE\_MAPPING\_DEACTIVATED, DEPARTMENT\_ROLE\_DEFAULT\_CHANGED.

- Producer source module is users (category USER\_MANAGEMENT). Register each type and approved global category mapping with the real Audit validator; no new category string or changes to secret/PII rejection. Read/no-op/replay emits no duplicate transition event.

## 6\. Role rename

Fresh-baseline rollout approved for the user's explicitly reset, disposable pre-production databases. Consolidate schema changes before production only after confirming each target is disposable/reset and no retained data depends on old Prisma history. A new baseline creates SALES\_EXECUTIVE directly with the same canonical seeded role UUID, department FK, sequence and current constraints; no rename/backfill DML is needed on an empty database. Update all source/test/comments/DTOs/docs and seed references. Never rewrite migration history on an environment that must retain its data; such an environment requires a forward migration or an explicitly authorized reset. No database was reset or migration applied by this documentation update.

## Employee-code and directory-status constants

EMPLOYEE\_CODE\_PREFIX='EMP-'; EMPLOYEE\_CODE\_SEQUENCE\_START=2001; EMPLOYEE\_CODE\_MAX\_LENGTH=32; database sequence name=user\_management\_employee\_code\_seq. These are schema/code constants, not configurable environment values or authorization signals.

Identity owns the persisted status and lifecycle; User Management exposes a derived directoryStatus. Do not create another user-status table, add PENDING to Identity's SQL CHECK, or persist a competing profile status.

| Canonical Identity status | directoryStatus / UI | Meaning |
| --- | --- | --- |
| INVITED | PENDING | Invitation-stage account; its invitation may separately be PENDING, EXPIRED, REVOKED or SUPERSEDED. |
| REGISTERED | PENDING | Password established; activation MFA incomplete. |
| ACTIVE | ACTIVE | Account activated; permissions and session validation still apply. |
| INACTIVE / LOCKED / SUSPENDED / DEACTIVATED | INACTIVE | Disabled or administratively held account; preserve the exact status for permitted UI explanation. |

- Use USER\_DIRECTORY\_STATUS={PENDING,ACTIVE,INACTIVE} as a code constant only. The existing status query continues to accept one canonical Identity status. Add directoryStatus=PENDING|ACTIVE|INACTIVE for the three UI filter options; supplying both filters returns400/0001. Omitted means all authorized lifecycle states, not all platform users.

- Send creates INVITED, Accept moves to REGISTERED, Verify Activation MFA moves to ACTIVE, atomically with each owning workflow. Resend/revoke/expiry do not fabricate a new account status. Revoking an invitation leaves the reusable identity INVITED under the existing contract.

- Temporary failed-password lockout is credential.lockedUntil and does not set users.status=LOCKED or directoryStatus=INACTIVE. LOCKED is an administrative/security hold. No arbitrary client status field is accepted by Invite/Accept.

- Return status and directoryStatus together. UI Pending means onboarding incomplete, not necessarily a currently usable invitation. Use invitationStatus and expiresAt from the invitation APIs for resend/revoke controls.

- Existing USER.READ/resource visibility, no-store, top-level pagination meta and dependency errors remain. The subsequent directory/team amendment approves Head peer-directory reads, self-inclusive My Team and separate KPIs. Joining date derives from first activation. Profile photo upload remains a separate future workflow.

## Bulk mapping Audit and resource types

Audit resources DEPARTMENT and DEPARTMENT\_ROLE\_MAPPING use source module users and its existing registered category. Bulk replacement uses one DEPARTMENT\_ROLE\_MAPPING\_UPDATED plus one DEPARTMENT\_ROLE\_DEFAULT\_CHANGED per actual default change (previous/new department IDs). The registered per-pair lifecycle vocabulary is reserved for operations that independently perform those transitions; do not duplicate bulk effects.

## Directory and team vocabulary and permission

| Constant | Values |
| --- | --- |
| USER\_DIRECTORY\_CONTEXT | DIRECTORY / MY\_TEAM |
| USER\_FILTER\_OPTION\_KIND | ROLE / REPORTING\_MANAGER / STATUS |
| USER\_DIRECTORY\_PRIMARY\_POSITION | PLATFORM\_ADMIN / SALES\_HEAD / SALES\_MANAGER / SALES\_EXECUTIVE |
| USER\_DIRECTORY\_SORT | displayName / employeeCode / dateOfJoining; optional - prefix |
| USER\_MANAGEMENT.TEAM.READ | Resource USER\_MANAGEMENT; action TEAM.READ; non-sensitive; no step-up; PLATFORM grants to Super Admin/Head/Manager/Executive |
| PLATFORM\_JOINING\_DATE\_SOURCE | Identity first activated\_at; UTC date projection |
| SALES\_TARGET\_DATE\_TIMEZONE | Asia/Kolkata for date-only original target deadlines |

Do not add TEAM.READ to the protected-administrator survivor permission set. It supplies no invitation, editing, account status or tenant-ownership authority.

| Actor with current scoped permission | User Management Sales directory | My Team |
| --- | --- | --- |
| Super Admin | All Sales Head/Manager/Executive profiles; root excluded | Caller/root plus all Sales descendants |
| Sales Head | All Sales Heads/Managers/Executives, including peers and other Heads' branches | Caller plus own direct/indirect reports |
| Sales Manager | Own reporting descendants; caller excluded | Caller plus own direct/indirect reports |
| Sales Executive | No User Management directory or summary | Self only; no other team directory |
| Other role only | No new Sales visibility granted by this slice | No new visibility granted; unrelated pre-existing contracts remain separate |

Directory requires current effective PLATFORM USER.READ and eligible actor context. My Team requires current effective PLATFORM USER\_MANAGEMENT.TEAM.READ. Actor reporting profile and current assignments are resolved by owning policies, not token role flags. The broad Sales Head rule permits directory/contact reads only, never peer edits/invites, hierarchy changes or Sales workload outside the caller's own team. Tenant-scoped USER.READ cannot grant platform Sales visibility. Multiple actor roles use an independently eligible authority path; every resource restriction still applies. Unavailable owning validation returns503, never an allow/empty fallback.

## Final directory eligibility and search semantics

Sales-directory entry requires both current PLATFORM USER.READ and an independently eligible Sales Head/Manager or actual Super Admin actor context. Executive-only and non-Sales-only actors, including Platform Support, receive403/2008 instead of empty200 or automatic broad directory access. Evaluate the complete current actor context: an additional Executive/non-Sales role must not cancel a legitimate Head/Manager/Super Admin authority path. This intentionally replaces the reported legacy catch-all USER.READ behaviour for the Sales directory; unrelated future support/bank use cases need their own policy. My Team uses TEAM.READ, never USER.READ, plus its own eligible actor/cohort policy.

Default sort is displayName ASC, then userId as deterministic tie-breaker. Employee-code numeric suffixes sort numerically. NULL employeeCode and joining dates sort last in both directions. Search is case-insensitive and accent-sensitive literal matching; verify/document a supported actual column collation rather than assuming the database default. No blanket CI\_AI conversion or change to normalized-email uniqueness. Benchmark any necessary collation/index adjustment. Unknown/hidden valid role IDs yield empty pages; malformed UUID400/0001. roleId matches primary business position, never secondary grants; SUPER\_ADMIN/PLATFORM\_SUPPORT filters cannot introduce non-Sales directory members.

Directory membership classification is stored primary business position; caller authority requires independently effective grants/context. No new permission or appCode allocation is made in this clarification.

## User lifecycle vocabulary, errors and Audit

| Constant | Values |
| --- | --- |
| USER\_MANAGEMENT\_ACTION\_TYPE | UPDATE\_USER / DEACTIVATE\_USER |
| USER\_DEACTIVATION\_REASON | LEFT\_ORGANISATION / ROLE\_NO\_LONGER\_REQUIRED / DUPLICATE\_ACCOUNT / SECURITY\_POLICY / OTHER |
| USER\_DEACTIVATION\_BLOCKER | TARGET\_NOT\_ACTIVE / SELF\_OR\_PROTECTED\_TARGET / RECIPIENT\_INELIGIBLE / PLAN\_TOO\_LARGE |
| USER\_MANAGEMENT\_RESOURCE\_TYPE | USER\_MANAGEMENT\_ACTION; existing USER and reporting resources remain |
| USER\_EDIT\_OPTION\_KIND | ROLE / REPORTING\_MANAGER |
| USER\_MANAGEMENT\_VERSION\_SCHEMA | um1.<canonical base64url SHA256>; strong quoted If-Match |
| USER\_DEACTIVATION\_IMPACT\_SCHEMA | dp1.<canonical base64url SHA256>; unsigned,not authority |
| USER\_MANAGEMENT\_REASON\_NOTE\_MAX\_LENGTH | 500; required for OTHER |
| USER\_MANAGEMENT\_BODY\_MAX\_BYTES | 32768; PATCH/POST ID-bearing routes included |

| Code | HTTP | Design message |
| --- | --- | --- |
| 3022 | 412 | User management state changed; fetch current representation and retry |
| 3023 | 409 | User update is not permitted in the current state |
| 3024 | 409 | No eligible recipient for the direct reports |
| 3025 | 409 | Deactivation preview is stale; review the current impact (allocated; unused in Release 1, which has no preview) |
| 3026 | 409 | User management action cannot be performed |
| 3027 | 503 | User management operation temporarily unavailable (Release 1 scope also covers: the notification outbox refused or was unavailable, nothing committed; a response read failed, nothing committed) |
| 3028 | 429 | User management write rate limit exceeded |
| 3029 | 409 | User has open sales obligations and cannot be deactivated. |
| 3030 | 409 | User lifecycle state does not allow this action |
| 3031 | 409 | Reactivation role or reporting manager is not valid. |

Reuse404/3001 User not found,428/3017 generic User Management precondition,and409/3021 replay conflict; preserve exact central text. New range must be checked/registered against the current repository before exposure; Confluence publication does not prove allocation in code. SQL CHECK and all Swagger errors update together.

Reason labels are code-level metadata,not a new editable Department-style entity. No new secret or new permission definition; current USER.UPDATE/USER.DEACTIVATE sensitive/fresh-MFA policy is preserved.

| Event | source\_module / category | Resource / permitted data |
| --- | --- | --- |
| USER\_UPDATED | identity / IDENTITY | USER; trusted affected user; bounded changedFields names only,not raw contact before/after |
| USER\_DEACTIVATED | identity / IDENTITY | USER; status ACTIVE→DEACTIVATED; safe action correlation; no private notes |
| USER\_DEACTIVATION\_COMPLETED | users / USER\_MANAGEMENT | USER\_MANAGEMENT\_ACTION/actionId; safe reasonCode and transfer/report counts only |

Existing USER\_BUSINESS\_PROFILE\_UPDATED,reporting-line and Authorization assignment events describe actual owning transitions,not duplicate summary actions. Register new/existing exact producer wrapper entries with the real Audit validator before release. Identity security invalidations use their existing resource/reason mappings. No raw reasonNote,names,phones,token/device data in generic Audit payloads; restricted note lives in the action table. CRM item-transfer history/events need their own approved concrete model before exposure.

## 18 October 2026 — neutral 3026 message

409/3026: User management action cannot be performed. This existing approved allocation covers self/root administrative mutation refusal and deactivation policy/capacity blockers. Keep field/safe diagnostic detail endpoint-specific; use the same central public message on Update, Edit Options and Deactivate. No new code is allocated.

## 26 October 2026 — Audit source module value

The User Management audit producer publishes `sourceModule` = `users`, matching the other producers (identity, authorization, notifications, audit, tenants, sales-crm, approvals). The event category remains `USER_MANAGEMENT`. Every earlier mention on this page of USER\_MANAGEMENT as the producer or source module means the `users` source module; the Audit metadata allow-list key is therefore `users:<eventType>` (for example `users:USER_DEACTIVATION_COMPLETED`).

## Release 1 error codes —

**Release 1 amendment, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md).** Implementation status: see 3.5.0 API Implementation Status Index. Not built. Checked against `docs/blueprint/error-codes.md` and `src`: 3029–3031 were unused; 3001 and 3010–3028 are allocated; 3002–3009 stay reserved.

### New codes

| Code | HTTP | Exception | Meaning |
| --- | --- | --- | --- |
| 3029 | 409 | `UserSalesObligationsOpenException` | "User has open sales obligations and cannot be deactivated." Deactivate User while the user is `PROSPECT_OWNER` or `PROPOSED_PROSPECT_OWNER` (3.5.11.I1). |
| 3030 | 409 | `UserLifecycleTransitionNotAllowedException` | "User lifecycle state does not allow this action": Deactivate on a DEACTIVATED user, or Reactivate on a user who is not DEACTIVATED. |
| 3031 | 409 | `UserReactivationPlacementInvalidException` | "Reactivation role or reporting manager is not valid." |
| 3032 | 409 | `UserReportsIncompatibleException` | "User has direct reports who cannot report to the new role." Update User and List User Edit Options (kind=REPORTING\_MANAGER) refuse a primary-role change whose new position the target's direct reports (ACTIVE, PENDING and invited ones) may not report to, for example a Sales Head with Managers demoted to Manager. Reports are never moved implicitly. `data[0]` carries `newPosition`, `directReportCount` and `reports` (`userId` and `position` of each blocking report only; `position` is null for a report without a profile). |
| 3033 | 409 | `NoEligibleReportingManagerException` | "No eligible reporting manager exists for the new role." Update User and List User Edit Options refuse a role change when no placed manager within the actor's reach could take the target in the new role (for example the only Sales Head demoted to Manager); returned instead of 3012 or an empty list. List User Edit Options returns it only when the proposed role differs from the current one. `data[0].newPosition` names the role. |

### Changed meanings

| Code | Change |
| --- | --- |
| 3024 | **Redefined** as "No eligible recipient for the direct reports": Deactivate User found direct reports and no eligible ancestor recipient within `MAX_REPORTING_DEPTH` (the walk ends at the root). The former "no ancestor fallback or override" rule is withdrawn. The old text "Deactivation transfer recipient is not eligible" is replaced in the table above. The `DeactivationRecipientIneligibleException` message, its unit test and any Swagger example change with implementation. |
| 3025 | Stays allocated and unused (no preview in Release 1; Preview User Deactivation 3.5.3.18 is not exposed). |
| 3026 | Unchanged: self or root target, and `PLAN_TOO_LARGE`. |
| 3027 | Also covers "the notification outbox refused or was unavailable; nothing committed" and "a response read failed; nothing committed". |
| 3023 | **Narrowed** (IB-29, 2026-12-01): no longer returned for direct reports that cannot follow a role change (now 3032). Still returned for a target that is not ACTIVE, a missing reporting manager, an ambiguous primary assignment and a lifecycle state that forbids the edit. |
