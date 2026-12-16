---
pageId: "117178458"
title: "3.5.3.0. Create User and Department Contract Decisions"
spaceKey: "MIDAS"
version: 16
lastModified: "2026-12-07T08:39:35.584Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117178458/3.5.3.0.+Create+User+and+Department+Contract+Decisions"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.0. Create User and Department Contract Decisions

**Table of Contents**

note3f6dbfc3ea46panel\_c1

Release 1, PO-approved 2026-10-28

Release 1, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index). Parts of §12, §13 and §14 are superseded for Release 1 and carry banners below; the Release 1 rules are in "Release 1 shared definitions" on the [3.5.3 User Management API Index](/wiki/spaces/IB/pages/112164865/3.5.3.+User+Management+API+Index), [3.5.3.19 Deactivate User](/wiki/spaces/IB/pages/117899282/3.5.3.19.+Deactivate+User+API+Specification) and [3.5.3.23 Reactivate User](/wiki/spaces/IB/pages/133562371/3.5.3.23.+Reactivate+User+API+Specification). The text of this page is otherwise unchanged.

> **Info**
>
> Create-user and Department design approved on 2026-10-17

## 1\. Approved scope and ownership

Incremental design for the reviewed Add New User modal and Super Admin-managed Department metadata. No new POST /users. Bank employment, full tenant onboarding, approvals, user editing/deactivation and CSV import are not implemented by this slice.

- Departments are a shared metadata catalogue owned by User Management. A department never grants permissions, tenant access or reporting authority. An authoritative role-to-department mapping controls permitted new selections.

- SALES\_HEAD, SALES\_MANAGER and SALES\_EXECUTIVE have fixed SALES placement, automatically selected and read-only. Their mapping to active SALES is invariant and cannot be removed, moved, made inactive or made non-default by catalogue management.

- Other roles can have multiple eligible departments and at most one active default. A multi-role bank user chooses one primary department from the union of departments permitted by the selected roles. Conflicting distinct Sales-position roles in one invitation remain refused.

- Existing assignments are retained after department/mapping deactivation; they are not silently moved. New invitations and activation require current eligibility. No automatic reparenting or grant changes occur.

- Super Admin catalogue administration requires a current effective explicit PLATFORM SUPER\_ADMIN assignment and the documented PLATFORM permission, checked through Authorization-owned policy; no role flag in the token is authority. Writes also require fresh Identity MFA.

- Tenant-specific employment and department membership is a separate future model. Do not put bank departments in a global Sales profile or add department\_id to Identity users. Bank invitations requiring unavailable Tenant Management still fail closed.

## 2\. Actor choices and frontend flow

- Open Add User only when current capabilities and business actor policy allow USER.INVITE. Sales Executives never see or execute Add User, including bank HR invitations.

- Load assignable roles through 3.5.2.28; exclude SUPER\_ADMIN for every actor. Super Admin sees eligible active remaining roles; Head sees Manager/Executive in their authorized branch; Manager sees Executive; Bank HR sees eligible tenant roles in their own bank.

- On role selection load 3.5.3.11 eligible departments. Fixed Sales is selected read-only. For applicable internal Sales roles, load 3.5.3.2 eligible reporting managers based on invitee target role, never a generic directory.

- Submit the existing POST /identity/invitations. First/last names and countryCode/mobileNumber are required; middleName optional. departmentId is required for ordinary invitations, including read-only SALES; reportingManagerUserId follows the existing flexible parent policy.

- The server checks all role/scope/department/hierarchy choices inside the shared SQL unit of work. Identity owns account/invitation; User Management owns business profile/reporting; Authorization owns pending grants; Notifications and Audit accept durable work in that same unit of work. Provider I/O is after commit.

- Accept/activation revalidate department and reporting placement; inactive metadata never grants stale access. The explicitly reset fresh baseline has no legacy invitation backfill. Any retained environment requires its own forward-migration/compatibility plan; never fabricate phone numbers or departments.

## 3\. Fields and policy

Retain firstName/lastName (trimmed 1–100 each), middleName optional ≤100; normalized email uniqueness unchanged. Require countryCode and mobileNumber for Send Invitation. countryCode is + followed by 1–3 digits; mobileNumber contains national digits, no formatting; concatenate and validate an international E.164-compatible number of at most 15 digits, using shared reviewed phone normalization. Do not assume India-only or globally enforce exactly ten digits. Phone is contact data, not a unique login identifier, OTP destination or phone-verification claim. Department catalogue is seeded with seven codes; bank defaults do not create new CxO/CEO role codes.

| Department code | Name |
| --- | --- |
| SALES | Sales |
| HR | Human Resources |
| TECHNOLOGY | Technology |
| EXECUTIVE\_OFFICE | Executive Office |
| BANKING\_OPERATIONS | Banking Operations |
| AUDIT\_COMPLIANCE | Audit & Compliance |
| PLATFORM\_SUPPORT | Platform Support |

The current leadership role remains BANK\_BOARD\_DIRECTOR. A later bank UX review may refine role vocabulary; department creation does not introduce roles.

## 4\. Cross-module transactions and lock order

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

## 5\. Role rename and database migration

Fresh-baseline rollout approved for the user's explicitly reset, disposable pre-production databases. Consolidate schema changes before production only after confirming each target is disposable/reset and no retained data depends on old Prisma history. A new baseline creates SALES\_EXECUTIVE directly with the same canonical seeded role UUID, department FK, sequence and current constraints; no rename/backfill DML is needed on an empty database. Update all source/test/comments/DTOs/docs and seed references. Never rewrite migration history on an environment that must retain its data; such an environment requires a forward migration or an explicitly authorized reset. No database was reset or migration applied by this documentation update.

## 6\. Errors and public ownership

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

Send Invitation: missing/malformed phone or departmentId → 400/0001; a well-formed but ineligible department choice → 422/3015; User Management dependency unavailable → 503/1056. Authorization failure retains its published mapping. Accept/activation dependency failures retain 1045/1053 as defined on their pages; placement/business ineligibility uses existing acceptance/activation mappings, not new success semantics.

## 7\. API and model links

New models: 3.6.3.3. Departments [[3.6.3.3. Departments]], 3.6.3.4. Department Role Mappings [[3.6.3.4. Department Role Mappings]]. Existing models: 3.6.3.1 User Business Profiles [[3.6.3.1. User Business Profiles]]; 3.6.3.2 User Reporting Lines [[3.6.3.2. User Reporting Lines]]. New catalogue and selector APIs are indexed on 3.5.3 User Management API Index [[3.5.3. User Management API Index]].

## 8\. Verification and release gates

- Fresh migrated/seeded SQL database: 7 departments, 10 seeded mappings, 11 roles with the same existing Executive role UUID, 19 delegation tuples, no legacy runtime role code.

- Real SQL races: mapping/default switch vs another switch; deactivation vs invitation acceptance; department selection vs Send; stale ETags; create idempotency; hierarchy + catalogue lock order. Both transactions must not commit incompatible state.

- Test the full actor matrix including hidden/forbidden Super Admin and Executive Add User. Invalid phone/department cannot leave profile/invitation/grants/notifications/audit partially committed.

- Test all errors/DTOs in Swagger with machine-readable appCode enums and one example per code/status. Tests, CI, migrated environments and provider checks are reported separately. New documentation never implies implementation complete.

## 9\. Employee codes and directory statuses — approved amendment

- Keep Identity user\_id and user\_business\_profile\_id as UUID primary keys. Replace the optional, unspecified employee\_id field with employee\_code in the fresh baseline; the public field is employeeCode. Do not retain two aliases for the same generated value.

- User Management allocates EMP-2001, EMP-2002, … from one database-wide BIGINT SQL sequence user\_management\_employee\_code\_seq, START WITH 2001, INCREMENT BY 1, NO CYCLE. Prefix EMP- and sequence start are schema/code policy, not runtime configuration. Gaps after rollback or allocation failure are expected; never promise contiguous numbering.

- Generate once when the first ordinary INTERNAL business profile is created, in the invitation SQL unit of work. Every non-bootstrap internal profile, including PLATFORM\_SUPPORT, requires a unique code. The designated PLATFORM\_ADMIN bootstrap root may have employee\_code=NULL. Bank employee identifiers belong to future tenant membership; do not allocate internal codes to bank invitees.

- Employee code is server-owned, immutable, never recycled after revocation/deactivation, and not a login identifier or permission grant. Clients must not submit employeeCode/employeeId in Send, Accept or resend requests. Normalized email remains the unique login identifier.

- Resend, activation, exact retry and authorized re-invitation of the same eligible INVITED identity reuse its profile and employeeCode. A failed Send rolls back the profile, account and durable handoffs; a sequence gap may remain. Never use COUNT+1, MAX+1, a process-local counter or a seeder sequence reset.

- Send success adds employeeCode:string for this release's supported internal invitees. List Users adds employeeCode:string|null and matches search against name, email or code within authorized visibility. Case-insensitive literal code search; no SQL wildcard interpretation. Return the persisted value, never derive it from page position.

- Employee code is business personal data: expose only in authorized user projections. Do not add it to access tokens, notification secrets or generic Audit metadata. No new secret or background job is needed.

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

## 10\. Claude implementation decisions D1–D11

Approved on 2026-10-17

| Decision | Final contract |
| --- | --- |
| D1 | departmentId remains required on every ordinary Send request. Bank role plans remain unavailable (Send503/1056) until authoritative tenant membership/storage exists; no internal profile or employee code is written for bank users. |
| D2 | Every ordinary internal invitee gets a business profile. Non-Sales internal users have position\_code=NULL, a valid department\_id and a generated employee\_code. |
| D3 | Require countryCode matching +\[1-9\]\[0-9\]{0,2}; mobileNumber has 4–14 national digits, total at most15 digits. Use the shared phone utility with libphonenumber-js country-aware possible-number validation and canonical normalization; a calling code must be recognized. No phone uniqueness or ownership verification is implied. No India-only rule. |
| D4 | Only a newly authorized re-invitation of reusable INVITED/no-credential/no-live-invitation identity may replace stored phone with the latest valid submission, atomically. Preserve userId, employeeCode and historical invitation snapshots. Resend does not change phone. |
| D5 | Eligible Departments uses directory/selector quota policy and429/3011. Its own resolver/storage outage or deferred tenant dependency is503/3010. Preserve503/2020 specifically for an Authorization dependency outage and503/1073 for authentication outage; never remap an outage to denial or empty success. |
| D6 | SUPER\_ADMIN, unknown/inactive or actor-unassignable role IDs return403/2008 after structural validation, without existence disclosure; malformed UUID/duplicate IDs/multiple distinct Sales positions or Sales mixed with non-Sales returns400/0001. Bank roles missing tenantId return400/0001; a supplied but unavailable tenant resolver returns503/3010. Keep the existing paged response, page/limit and top-level meta. Fixed/default IDs describe the entire authorized candidate set and may be outside the current page. Advisory reads do not trigger step-up. |
| D7 | PUT mappings: unknown/inactive/SUPER\_ADMIN target role400/0001; missing/nondefault fixed Sales mapping on SALES or Sales mapped elsewhere409/3018. Non-Sales eligible roles may map to SALES. Updating an INACTIVE department is allowed, but assigning any default there returns409/3018. A default on an inactive department is ignored by selection; absent another eligible default, explicit choice is required. |
| D8 | One DEPARTMENT\_ROLE\_MAPPING\_UPDATED event for an actual replacement of the addressed set, plus one DEPARTMENT\_ROLE\_DEFAULT\_CHANGED per role whose designated default changes, recording prior/new department IDs. Stamp affected old/new parents. No duplicates for replay/no-op; no additional per-row mutation events for the same bulk replacement. Direct future mapping lifecycle operations retain their registered events. |
| D9 | One strong Department ETag covers its metadata and mappings. Actual mapping changes advance parent updatedAt/rowVersion; a successful PATCH can make a pending mappings PUT stale412/3016. An exact no-op with a current tag changes no stamp/event. |
| D10 | Definitive Department ineligibility at Accept returns400/1040 with the existing generic invitation message, not an administration error. Dependency unavailable at Accept remains503/1045. Verify Activation MFA keeps its published placement refusal1053; invalid MFA challenge1046 is a different condition. |
| D11 | Keep SALES\_EXECUTIVE→TENANT.CREATE, preserving current sensitivity/fresh-MFA policy. Prospect creation starts unassigned. It grants no USER.INVITE or bank ownership; Executives may not invite any role. |

- Executive-only actors are denied Add User despite an accidental USER.INVITE grant. Evaluate the actor's complete current assignment context: holding an Executive role in addition to an independently eligible Head/Manager/Super Admin assignment must not erase that legitimate authority; position/delegation checks still apply.

- Create Department reuses the existing durable ledger: Idempotency-Key 1–100 characters from \[A-Za-z0-9.\_:-\], one header. Missing428/3017, malformed400/0001, changed payload409/3021. Scope actor+operation+key; recheck current authority and fresh MFA before replay; retain completed successful receipts24h by default (startup-validated24–168h). No durable failed response; same-key in-flight creates serialize.

- Authorization publishes the transaction-aware actual effective PLATFORM SUPER\_ADMIN authority port; no token-role shortcut or foreign repository read.

- Keep user-management:department-catalogue after per-user security gates and before hierarchy/protected-administration/Authorization gates. Update ADR-0060 and canonical lock constants; pure discovery reads acquire no application mutex.

- ADR-0060 addendum supersedes enum-only departments and documents the shared-database FKs. Audit resource types are DEPARTMENT and DEPARTMENT\_ROLE\_MAPPING under USER\_MANAGEMENT's registered category; verify with the real publisher.

- Startup validates bounded page sizes, per-route distributed rate limits and idempotency TTL; 32KiB request caps cover ID-bearing PATCH and PUT paths. Keep19 delegation tuples; the Department slice reaches43 permissions, and the later TEAM.READ extension reaches44. No new secret.

## 11\. Implementation acceptance additions

Real-SQL concurrent employee allocation; failed Send rollback with allowed sequence gaps; stable codes across resend/re-invite/activation; bootstrap exemption and sequence preservation. Test all canonical-status to directoryStatus mappings, reject combined status/directoryStatus filters, and demonstrate temporary credential lockout does not appear as administrative INACTIVE. Include exact D5/D6 selector errors and paged JSON in Swagger. Fresh-baseline gates and any retained-environment forward-migration plan are separate evidence.

## 12\. Directory, My Team and KPI decisions — 17 October 2026

> **Note**
>
> **Superseded by the R1 flat directory (2026-10-28).** Release 1, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md): every Sales member (the Super Admin root, Sales Heads, Managers and Executives) sees the whole Sales directory, the users summary and the directory filter options with `USER.READ`, including the root. Acting (edit, deactivate, reactivate, invite) stays downline-only. The "User Management Sales directory" column of the table below is kept as history. See "Release 1 shared definitions" on the 3.5.3 User Management API Index [[3.5.3. User Management API Index]].

Approved on 2026-10-17

| Actor with current scoped permission | User Management Sales directory | My Team |
| --- | --- | --- |
| Super Admin | All Sales Head/Manager/Executive profiles; root excluded | Caller/root plus all Sales descendants |
| Sales Head | All Sales Heads/Managers/Executives, including peers and other Heads' branches | Caller plus own direct/indirect reports |
| Sales Manager | Own reporting descendants; caller excluded | Caller plus own direct/indirect reports |
| Sales Executive | No User Management directory or summary **Superseded (R1, 2026-10-28):** Release 1 gives every Sales member (Super Admin root, Heads, Managers, Executives) the whole Sales directory, summary and filter options with USER.READ; acting stays downline-only. | Self only; no other team directory |
| Other role only | No new Sales visibility granted by this slice | No new visibility granted; unrelated pre-existing contracts remain separate |

Directory requires current effective PLATFORM USER.READ and eligible actor context. My Team requires current effective PLATFORM USER\_MANAGEMENT.TEAM.READ. Actor reporting profile and current assignments are resolved by owning policies, not token role flags. The broad Sales Head rule permits directory/contact reads only, never peer edits/invites, hierarchy changes or Sales workload outside the caller's own team. Tenant-scoped USER.READ cannot grant platform Sales visibility. Multiple actor roles use an independently eligible authority path; every resource restriction still applies. Unavailable owning validation returns503, never an allow/empty fallback.

- One member is one userId, counted once, independent of the number of access roles. The primary business position is the KPI classification; roles are not counted as people. Directory contains Sales positions only. My Team is UNION(caller, current reporting descendants), excluding bank users and unrelated support profiles. Only a Super Admin caller contributes PLATFORM\_ADMIN/root to that team's total; do not fabricate a root for a Sales user.

- Current ACTIVE and PENDING reporting edges participate in read-only discovery. PENDING means an outstanding placement intent, not effective permissions; expired invitation links do not silently remove that placement. Revoked/superseded ENDED pending placements do not participate.

- Retain inactive members in authorized reads. If no current edge exists, the latest effective historical edge ended specifically USER\_DEACTIVATED may serve as their read-only placement until an explicit newer placement supersedes it. Never resurrect an ended revoked invitation edge or an older branch after reassignment. This read rule grants no manager, invitation or mutation authority.

- Use bounded recursive traversal with cycle/depth integrity detection; repeated user IDs are deduplicated, and corrupt graphs return500/0000 with integrity telemetry. Do not silently truncate a subtree or change its manager.

- Search, role, reporting-manager and status filters intersect the authorized cohort before count/order/paging. reportingManagerUserId means direct parent equality, not subtree expansion. My Team establishes the full caller subtree first. A well-formed filter matching no authorized member returns an empty page; filters cannot broaden visibility.

- KPIs always use the unfiltered authorized cohort, including Pending/Active/Inactive accounts. Summary endpoints reject table search/filter/page parameters400/0001. List meta.total counts filtered rows. KPI cards remain unchanged when table filters change.

- Related summaries and list requests may observe different moments. Each response states evaluatedAt; never promise one snapshot across separate HTTP calls. Within a directory response counts and membership use one SQL statement over the same rowset, including an anchor total on empty pages.

dateOfJoining means platform joining date, not employment date. Source of truth is Identity.users.activated\_at at the FIRST successful activation. Set it once and preserve it through subsequent login, reactivation, role changes, reinvitation and profile edits. Return joinedAt as ISO-8601 UTC timestamp and dateOfJoining as its UTC calendar YYYY-MM-DD; pending/unactivated users return null. Do not use invite-created time or request a joining date in Add User. Retire the former independent user\_business\_profiles.date\_of\_joining from the reset baseline; retained databases need a reviewed forward migration. Root bootstrap supplies its genuine activation instant; if legacy provenance is unknown, leave null rather than invent a date.

Profile photos are self-managed through a future profile workflow, not an Add User input. Initial release returns avatar:null and the frontend renders initials from displayName; no uploaded-photo support or storage entity is claimed. Contract shape is avatar:{url:string,updatedAt:string}|null for later owning-profile integration; do not accept arbitrary external URLs or return expired access links. Photo upload/security/Blob lifecycle needs its own future specification.

- Each row shows personal current workload: currentAssignedTenants, incompleteTargets and overdueTargets. A Manager's row does not roll up Executive assignments. Zero is valid only after a successful authoritative lookup finds no matching records.

- Current assigned tenants counts distinct prospect/bank tenant IDs currently owned directly by the member, including an Active Client if ownership remains. Unassigned prospects and former-owner access do not count. Department/reporting membership never implies ownership.

- Incomplete targets are current acquisition assignments without the approved initial-payment completion. Overdue is a subset whose original end date has passed. Archived/Lost/On Hold prospects remain incomplete and can be overdue; transfers preserve original dates. At a date-only deadline, overdue begins at00:00 Asia/Kolkata on the next day; timestamp deadlines use expires/endAt<=evaluatedAt. The owning Sales CRM contract must record which representation is used; no runtime interpretation of an ambiguous date.

- Team overdue KPI counts distinct underlying target IDs over the unfiltered self-inclusive team, once each. One target is not counted at both Manager and Executive after distribution. Do not add overdue to incomplete. Team membership does not alter historical completion credit.

- Sales CRM owns assignments/targets and their query implementation. User Management calls its batch and cohort aggregate ports, not foreign repositories. Team routes depend on a real provider-backed adapter; until it exists they are NOT STARTED/unavailable, not built with mock zeros. Any required metric failure returns503/3010; no partial success disguised as complete data.

- Membership/contact data and workload can be observed at different source times. Return workloadEvaluatedAt separately, document no cross-provider atomic snapshot, and revalidate the authorized team before serialization if a membership change is detected.

Directory and summary use existing USER.READ. Introduce one non-sensitive permission USER\_MANAGEMENT.TEAM.READ, resource USER\_MANAGEMENT/action TEAM.READ, no step-up; seed explicit PLATFORM grants to Super Admin, Sales Head, Sales Manager and Sales Executive. This grants only the self-inclusive team projection, never USER.READ or USER.INVITE to Executives. Permission catalogue total becomes44; roles remain11 and delegation tuples19. Add User restrictions remain unchanged.

Filter option endpoint uses the selected context's read authority, never USER.INVITE or assignment delegation. The Identity published directory view is an explicit shared-database read-contract exception; include an ADR-0006 addendum with exported fields, privacy and migration ownership. Directory and card queries need no new SNAPSHOT provisioning prerequisite.

| New document | Reference |
| --- | --- |
| 3.5.3.12 Get Users Summary | API specification [[3.5.3.12. Get Users Summary API Specification]] |
| 3.5.3.13 List My Team | API specification [[3.5.3.13. List My Team API Specification]] |
| 3.5.3.14 Get My Team Summary | API specification [[3.5.3.14. Get My Team Summary API Specification]] |
| 3.5.3.15 List User Filter Options | API specification [[3.5.3.15. List User Filter Options API Specification]] |
| 3.6.1.14 Identity Directory Projection | Published read view [[3.6.1.14. User Directory Projection (Published Read View)]] |
| 3.6.3.5 Directory/Team Read Model | Logical read model [[3.6.3.5. User Directory and Team Read Model]] |
| 3.4.12.1 Sales Workload Query Contract | Owning Sales CRM port [[3.4.12.1. Sales Workload Query Contract for My Team]] |

## 13\. Directory implementation clarifications — 18 October 2026

Approved implementation clarifications on 2026-10-18

> **Note**
>
> **Superseded by the R1 flat directory** (items 3–5 of the table below). Release 1, PO-approved 2026-10-28: the Super Admin, Sales Heads, Managers and Executives all see every Sales member, including the root; Executives hold `USER.READ`. See "Release 1 shared definitions" on the 3.5.3 index.

| Decision | Final contract |
| --- | --- |
| 1 | Sales CRM model first; no stop-gap SQL model. |
| 2 | Build shared cohort infrastructure, defer exposure of the two complete workload-dependent team routes; no nullable success/dead503 routes. |
| 3 | Sales directory requires PLATFORM USER.READ plus eligible Sales/root actor context; Executive-only/non-Sales-only403/2008; multi-role authority path evaluated independently. |
| 4 | Directory members are the three Sales positions; root/non-Sales excluded except minimal parent references. |
| 5 | Full directory includes unplaced/revoked-invite Sales profiles with reportingManager=null; subtree membership still needs a valid read path. |
| 6 | New child reporting edges override historical Manager edges; inactive Manager read placement never retains former children after reassignment. |
| 7 | Cycles/depth overflow500/0000; query timeout503/3010. |
| 8 | Prerequisite batch owns SALES\_EXECUTIVE rename, including position constants/constraints, preserving role UUID; integrate first. |
| 9 | roleId filters primary business position, not secondary grants; root/support filters empty in Sales directory. |
| 10 | Authorization outage503/2020; own directory outage503/3010; authentication outage503/1073. |
| 11 | No2009 on these passive reads. USER.READ already has sensitive=false/step-up=false; do not introduce a global read-assurance bypass. |
| 12 | displayName ASC/userId tie-break by default; null codes/dates last both ways; numeric employee suffix. |
| 13 | Case-insensitive, accent-sensitive literal search; verify actual collation, no blanketCI\_AI/identity-uniqueness change. |
| 14 | Use documented validated paging config, reusing prerequisite implementation; no competing hard-coded reader. |
| 15 | MY\_TEAM filter options can ship without workload under TEAM.READ/cohort policy. |
| 16 | Root manager options derive only from parents of visible rows; Head directory filter can return other visible Heads directly under that root. |
| 17 | One owner/open baseline; retained/frozen history uses forward migrations; no database reset implied. |
| 18 | Both joining fields on directory/team; Send response unchanged, no added null date fields. |
| 19 | UTC joining date and Asia/Kolkata date-only target deadline are intentionally distinct. |
| 20 | Genuine first bootstrap activation is root joining instant; preserve on rerun, unknown legacy provenance remains null. |
| 21 | Repository conditional write-once guard plus service/concurrency tests; no trigger. |
| 22 | avatar:{url,updatedAt}\|null; null initially on directory/team. |
| 23 | Phone exposed only within complete authorized contact projection; no verification claim. |
| 24 | 43 permissions after Departments;44 after TEAM.READ,11 roles,19 delegation rules. Verify tuples rather than only grant totals. |
| 25 | TEAM.READ has its own guard. Member business position and caller access-role authority are separate; never repair grants/placement in a read. |
| 26 | Reuse rate SETTINGS, separate per-route counters; filter-option actor contexts separate, per-IP route budget shared. |

Release sequencing: design the authoritative Sales CRM prospect/target/deadline/ownership/transfer model first; no stop-gap persistence. Directory, Users Summary, context-aware filter options and shared team-membership/query infrastructure may proceed after the prerequisite invitation/Department batch integrates. List My Team and My Team Summary remain unexposed and NOT STARTED until a real workload adapter satisfies the complete contract. Do not add nullable-workload success responses, fake zeros or intentionally dead exposed503 routes. Frontend-only development fixtures may match the published DTO but are not backend implementation.

Sales-directory entry requires both current PLATFORM USER.READ and an independently eligible Sales Head/Manager or actual Super Admin actor context. Executive-only and non-Sales-only actors, including Platform Support, receive403/2008 instead of empty200 or automatic broad directory access. Evaluate the complete current actor context: an additional Executive/non-Sales role must not cancel a legitimate Head/Manager/Super Admin authority path. This intentionally replaces the reported legacy catch-all USER.READ behaviour for the Sales directory; unrelated future support/bank use cases need their own policy. My Team uses TEAM.READ, never USER.READ, plus its own eligible actor/cohort policy.

The Super Admin/Head Sales directory contains otherwise valid Sales primary-position profiles even without a current reporting edge; return reportingManager=null. A revoked/expired invitation does not delete the identity/profile. Manager-downline and My Team descendants require the documented current or narrowly retained inactive read path; no path means no descendant membership. My Team still includes its caller. Absence of a reporting edge is not a missing Identity-row integrity error.

Current child edges always win. Retaining an inactive Manager's own last USER\_DEACTIVATED placement is read-only and never resurrects their former children. If the owning deactivation workflow reparents Executives to a Head, traverse those new Head edges and ignore ended Manager edges. No reparent/target-transfer workflow is introduced by this read batch. Business profile membership/display is independent from secondary access roles; a member does not silently disappear when their access role ends, while callers still need current authority.

Default sort is displayName ASC, then userId as deterministic tie-breaker. Employee-code numeric suffixes sort numerically. NULL employeeCode and joining dates sort last in both directions. Search is case-insensitive and accent-sensitive literal matching; verify/document a supported actual column collation rather than assuming the database default. No blanket CI\_AI conversion or change to normalized-email uniqueness. Benchmark any necessary collation/index adjustment. Unknown/hidden valid role IDs yield empty pages; malformed UUID400/0001. roleId matches primary business position, never secondary grants; SUPER\_ADMIN/PLATFORM\_SUPPORT filters cannot introduce non-Sales directory members.

Migration ownership: one designated owner edits the explicitly open consolidated fresh baseline for the role rename, employee code, profile date retirement and Identity view. Prerequisite invitation/Department changes integrate first; no competing baseline edits. A frozen/applied baseline for retained data requires forward migration; no unapproved reset. Identity activated\_at is write-once: the owning repository rejects clearing/replacing a non-null value and atomically sets the first value alongside the permitted activation transition. Service checks and real-SQL retry/concurrency tests also apply; no DB trigger is required. Preserve the genuine bootstrap first-activation instant; never invent legacy provenance.

Return joinedAt plus UTC dateOfJoining only on List Users/My Team as specified. Send Invitation keeps its existing success contract including employeeCode; do not add null joining fields. UTC joining-date projection and Asia/Kolkata date-only Sales deadlines intentionally express different concepts. Avatar remains{url,updatedAt}|null and always null in this release; phone is returned only to fully authorized business-contact readers with no-store and PII-safe telemetry.

Use validated USER\_MANAGEMENT\_API\_PAGE\_DEFAULT/MAX (20/100 defaults, hard maximum100), reusing prerequisite configuration work. Reuse USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_\* settings but use distinct SQL counter keys per route. Filter-option per-user keys also separate DIRECTORY/MY\_TEAM contexts; per-IP route quota stays shared. Detected cycle or configured depth overflow500/0000 with integrity telemetry; query/provider timeout503/3010. No new configuration switch can widen authority.

## 14\. View, Edit and Deactivate User — approved 18 October 2026

Approved on 2026-10-18

> **Note**
>
> **Superseded for R1 by the 2026-10-28 Release 1 decisions** (Deactivate User: decisions 4, 5 and 8 of the table below and the deactivation rules in this section). Release 1 refuses deactivation while Sales obligations are open (409/3029), moves direct reports to the nearest eligible ancestor or refuses with 409/3024 ("No eligible recipient for the direct reports"), keeps a retained placement and uses no preview. See 3.5.3.19 [[3.5.3.19. Deactivate User API Specification]].

| Decision | Approved rule |
| --- | --- |
| 1 | Super Admin manages other Sales users across organisation; Head own Managers/Executives; Manager own Executives; Executive no administrative writes. View scope is broader and independent. |
| 2 | Edit first/middle/last name,phone,primary Sales role and reporting manager; code/email/first joining date immutable; SALES read-only. |
| 3 | Owning role/delegation/hierarchy validation; preserve personal portfolios; reject incompatible child hierarchy; no silent reparent in Edit. |
| 4 | Deactivation transfers all target-owned current banks/prospects/Active Clients and incomplete targets to actual parent; direct reports move there; deeper links and historical credit/dates preserved. |
| 5 | Unavailable/ineligible actual reporting manager blocks deactivation; no silent ancestor or client recipient override. |
| 6 | Canonical DEACTIVATED/display INACTIVE; end account access and security contexts; no self/root action or protected-continuity bypass; fresh MFA. |
| 7 | Immediate authorized execution without Approvals; required closed reason,optional restricted note (OTHER requires note). |
| 8 | Preview exact recipient/counts; authoritative complete impact/version recomputation at confirmation; stale review required even if aggregate counts are unchanged. |

| Actor with current scoped permission | View | Edit / Deactivate |
| --- | --- | --- |
| Super Admin | All Sales users; self/root profile by separate self/team read policy | Other Sales users across the organisation; root/self-deactivation not permitted |
| Sales Head | All Sales users, including peers | Managers/Executives in own downline only |
| Sales Manager | Own downline; self through TEAM.READ self ownership | Own reporting Executives only |
| Sales Executive | Own user through TEAM.READ+ownership; no generic directory | No administrative edits or deactivation |
| Other/non-Sales-only | No new Sales visibility | No new administrative authority |

Current grants and business scope both apply; role names/profile labels alone are not authority. Multi-role actors may use an independently eligible current path, but peer directory visibility never grants edit/transfer rights. Generic directory authority is USER.READ; own/team profile reads may instead use TEAM.READ with the same self/subtree policy. Unauthorized/absent target details use404/3001 after entry authority, without existence disclosure. Missing operation authority403/2008.

Protected targets retain central policy: a Head/Manager may not administer a target with an effective protected SUPER\_ADMIN grant merely because their primary Sales position is lower. Authorization verifies eligible protected-administrator caller provenance where applicable, plus fresh MFA and the survivor rule, before any eligibility-reducing change. No caller/body/env bypass. Root/self administrative mutation is outside these Sales management actions.

- Editable contact fields: firstName,lastName (trimmed1–100),middleName(optional≤100;null explicitly clears),countryCode/mobileNumber as a pair with existing possible-number normalization. At least one field; unknown/read-only fields rejected400/0001.

- Employee code, email, joinedAt/dateOfJoining, departmentId, status,directoryStatus, arbitrary roles/scopes and avatar are not PATCH inputs. SALES remains fixed/read-only. Photo and self-profile changes are separate future scope.

- Contact-only edits support INVITED/REGISTERED/ACTIVE targets. Role/reporting-manager changes require ACTIVE. Other lifecycle states return409/3023 for this slice; pending invitation placement changes use existing revoke/re-invite workflows rather than rewriting accepted provenance.

- primaryRoleId changes the one primary Sales business position. Preserve all unrelated secondary assignments/scopes. Authorization resolves exactly one old primary Sales assignment using current position, explicit PLATFORM scope and source provenance; ambiguity returns409/3023 for explicit reconciliation. Never revoke every assignment or infer a new primary role arbitrarily.

- Authorization validates a trusted USER\_UPDATE operation purpose mapped only to USER.UPDATE, targetUserId required, one new Sales-role plan with PLATFORM scope, existing delegation and protected rules. It atomically replaces only the old primary assignment through its owning mutation port; no broad ASSIGNMENT.CREATE/REVOKE grant is added to Sales roles. Public Authorization APIs cannot accept the internal purpose.

- reportingManagerUserId never clears the required parent. Role/manager changes validate the simulated post-change hierarchy including existing direct reports, exclude self/descendants as candidate parents, and preserve actor scope. Reject incompatible children with409/3023; no implicit report reassignment during Edit.

- Existing personally owned banks/targets and historical credit stay with the person on role/manager change. Reporting visibility reflects the new committed hierarchy. Reparent closes old edge and opens the new edge at one UTC boundary; position/assignment/profile changes commit together.

- Immutable email/employee code/first activated\_at and credentials remain unchanged. New phone is canonical contact data, not a verified OTP/login identifier. Actual no-op with current If-Match changes no versions, action record or business event.

- Only ACTIVE Sales users are eligible in this slice. INVITED/REGISTERED accounts use invitation management; already DEACTIVATED is successful only on an authorized exact durable replay, otherwise409/3023. No hard deletion or reactivation workflow is added.

- Recipient is the target's actual current reporting manager, resolved server-side and revalidated for current ACTIVE/unrestricted Identity, compatible effective Sales/root position/grant and capacity. No request recipient override, self-recipient, inactive manager or automatic ancestor fallback. Refuse409/3024 until an explicit valid reporting relationship exists.

- Transfer ALL personally owned current bank/prospect ownership, including paid Active Clients if still owned, and all incomplete acquisition targets, including overdue/archived/Lost/OnHold. Preserve original dates and historical completed credit. Transfer only target-owned resources; descendants' own portfolios stay with them.

- Reassign every current direct ACTIVE/PENDING report to that same recipient. Deeper descendants keep their immediate parents. Validate resulting hierarchy/pending invitation plan; update source-bound pending placement through the owning workflow so later activation follows the explicit approved reassignment. No expired/revoked historical edge resurrection.

- Set Identity status DEACTIVATED and invalidate sessions/refresh tokens using existing ACCOUNT\_DEACTIVATED reason. Invalidate pending challenges/recovery contexts/invitations and disable active push endpoints through Identity's owning contract. Preserve device/credential/history records; no DEVICE\_REVOKED email or unrelated reason reuse. Retained role records supply no authority while account is ineligible; no automatic restoration is designed.

- Reject self-deactivation and direct root deactivation409/3026. Every eligibility-reducing writer uses the shared protected-administration protocol and current survivor check, even if the target's Sales role is non-protected. No approval bypass, feature flag or HTTP override.

- Fresh MFA,USER.DEACTIVATE,scope,recipient,If-Match and full preview fingerprint are rechecked inside commit locks. Authority is revalidated for the current recipient and every affected cohort. Preview never grants authority.

- Return success only when Identity/User Management/Authorization/CRM action records and durable Audit handoff commit atomically in one supported SQL unit of work. Provider I/O is after commit. No partial deactivation followed by asynchronous best-effort transfers.

- CRM ownership/targets have no approved persistence model yet. Preview, assigned-tenants listing and Deactivate remain unexposed until authoritative adapters/transfer model exist. No mock zeros, stop-gap tables, null workload success or intentionally dead exposed routes.

- GET core user detail returns one strong quoted ETag over the complete core management representation and relevant owning versions (Identity contact/lifecycle, business profile, current reporting/parent display, Department and primary/role display). It is an opaque um1.<base64urlSHA256> state validator, not a body-hash/weak tag, authentication token or client rowVersion.

- PATCH and Deactivate require If-Match: missing428/3017; malformed/weak/repeated400/0001; stale412/3022. Compare against authoritative re-read after entry authorization and locks. Stale retries fail before no-op recognition.

- Deactivation preview is a passive GET, with no receipt write/session renewal. Return the target managementVersion,recipient,full counts,blockers and dp1.<base64urlSHA256> previewVersion.

- Hash a canonical versioned impact snapshot:actorId,targetId,target management state,recipient identity/eligibility versions,all direct-report IDs/versions/pending-plan versions,all personally owned bank/target IDs and versions or a provider's proven equivalent owner-generation stamp. Counts alone are insufficient. Never return raw fingerprint inputs/large ID arrays.

- Preview fingerprint is unsigned and stateless; no new signing secret/table/expiry claim. It proves neither issuance nor permission. A client-supplied hash cannot bypass current authorization or exact server recomputation. Any material change requires a new preview409/3025 even when counts remain equal.

- Every CRM assignment/transfer/reporting writer must participate in the same affected-owner/hierarchy lock/fencing protocol. Acquire user gates in sorted order,Department catalogue if needed,hierarchy,protected-administration,Authorization gates,then CRM owner/record gates in stable order. If discovered impact changes the lock set, rollback and bounded restart under the existing protocol.

- Keep the entire action in one SQL UOW; adapters using incompatible stores cannot claim distributed atomicity. Such a provider choice needs a separately approved durable orchestration design before exposure. No app mutex held across remote provider I/O.

Successful real PATCH/Deactivate writes an immutable User Management action row in the same SQL UOW. It stores trusted actor/target/recipient,reason code,optional bounded restricted note,impact counts,version fingerprints,correlation and action provenance. Do not copy credentials or full personal snapshots. Raw note is never placed in generic Audit metadata,logs or response; SQL access is restricted and retains existing platform database encryption controls. Existing shared replay-ledger cleanup does not delete action history.

A primary Sales-role edit uses a new trusted internal operationPurpose USER\_UPDATE, fixed to USER.UPDATE, with targetUserId required and one supported Sales-role/PLATFORM plan. It reuses current delegation/protected policy,simulates final hierarchy and revalidates in the caller SQL UOW. Authorization replaces only the unambiguous old primary assignment; preserves unrelated grants and old validity-window bounds; never converts a temporary grant to permanent. USER\_UPDATE is not an assignment source type: use existing ADMIN\_ASSIGNMENT provenance with the owning approved action reference. No free permission string,public purpose override or broad ASSIGNMENT.CREATE/REVOKE grants are added to Sales roles.

Scope includes three supporting frontend APIs:target-specific edit options,User Management configuration/reasons,and separately authorized paged assigned tenants. Core View/Edit remains independent of loading assignment details. New action SQL table3.6.3.6 and logical impact model3.6.3.7 are documented; no preview table/signing secret. No generic email/photo/status/reactivation API or Approvals workflow is added.

Implementation state boundaries:contact edits support INVITED/REGISTERED/ACTIVE; role/reporting changes and deactivation require ACTIVE in this slice. Other states use their owning invitation/reactivation/security workflows rather than a generic state setter. Known ambiguity or invalid child hierarchy is a state conflict,not guessed repair.

USER.UPDATE and USER.DEACTIVATE already exist and require fresh MFA; grant their PLATFORM use to Head/Manager only under the actor/downline policy. No new permission definitions:final baseline remains44 permissions,11 roles,19 delegation rules. New3022–3028 are approved design allocations pending current repository collision/registration checks;3001/3017/3021 are reused with central meanings.

| Event | source\_module / category | Resource / permitted data |
| --- | --- | --- |
| USER\_UPDATED | identity / IDENTITY | USER; trusted affected user; bounded changedFields names only,not raw contact before/after |
| USER\_DEACTIVATED | identity / IDENTITY | USER; status ACTIVE→DEACTIVATED; safe action correlation; no private notes |
| USER\_DEACTIVATION\_COMPLETED | users / USER\_MANAGEMENT | USER\_MANAGEMENT\_ACTION/actionId; safe reasonCode and transfer/report counts only |

Existing USER\_BUSINESS\_PROFILE\_UPDATED,reporting-line and Authorization assignment events describe actual owning transitions,not duplicate summary actions. Register new/existing exact producer wrapper entries with the real Audit validator before release. Identity security invalidations use their existing resource/reason mappings. No raw reasonNote,names,phones,token/device data in generic Audit payloads; restricted note lives in the action table. CRM item-transfer history/events need their own approved concrete model before exposure.

| Page | Purpose |
| --- | --- |
| 3.5.3.16. Get User Details API Specification [[3.5.3.16. Get User Details API Specification]] | GET /api/v1/users/{userId} |
| 3.5.3.17. Update User API Specification [[3.5.3.17. Update User API Specification]] | PATCH /api/v1/users/{userId} |
| 3.5.3.18. Preview User Deactivation API Specification [[3.5.3.18. Preview User Deactivation API Specification]] | GET /api/v1/users/{userId}/deactivation-preview |
| 3.5.3.19. Deactivate User API Specification [[3.5.3.19. Deactivate User API Specification]] | POST /api/v1/users/{userId}/deactivate |
| 3.5.3.20. List User Edit Options API Specification [[3.5.3.20. List User Edit Options API Specification]] | GET /api/v1/users/{userId}/edit-options |
| 3.5.3.21. Get User Management Configuration API Specification [[3.5.3.21. Get User Management Configuration API Specification]] | GET /api/v1/users/configuration |
| 3.5.3.22. List User Assigned Tenants API Specification [[3.5.3.22. List User Assigned Tenants API Specification]] | GET /api/v1/users/{userId}/assigned-tenants |
| 3.6.3.6. User Management Actions [[3.6.3.6. User Management Actions]] | New SQL action history |
| 3.6.3.7. User Management Version and Deactivation Impact Read Model [[3.6.3.7. User Management Version and Deactivation Impact Read Model]] | Logical version/impact model |
| 3.4.12.2. Sales Ownership Transfer Contract for User Deactivation [[3.4.12.2. Sales Ownership Transfer Contract for User Deactivation]] | Future CRM transfer adapter contract |

## Lifecycle release ordering

1:integrate prerequisite Department/employee-code and directory foundations.2:action schema,versioned Identity contacts,USER\_UPDATE Authorization adapter,hierarchy simulation and seed grants.3:core View/contact Edit/edit-options/configuration.4:publish authoritative CRM ownership/target/transfer entities and implement atomic adapters/owner fencing.5:assigned-tenants,preview andDeactivate exposure after real-source race gates. No step claims built status. The action history table is not a stop-gap CRM ownership model.

## Explicit deactivation reassignment provenance

> **Note**
>
> **Superseded for R1 by the 2026-10-28 Release 1 decisions** (the "actual parent" recipient rule below). In Release 1 the recipient is the nearest eligible ancestor (3.5.3.19 [[3.5.3.19. Deactivate User API Specification]]); `placement_action_id` provenance still applies.

Deactivation reassignment is an explicit approved transition to the deactivated person's actual parent, not an invitation picker fallback. Another eligible sibling Manager does not redirect these reports elsewhere. Existing allowed role ancestry,scope,cycle,recipient and protected policies still apply. For a transferred pending invitee, activation validates the current recipient and the trusted deactivation placement provenance; it must not reject the approved direct-to-Head/root placement solely because another intermediate manager exists. Never accept a client claim that an intermediate is unavailable.

Add nullable placement\_action\_id on user\_reporting\_lines,FK to user\_management\_actions.action\_id (NO ACTION). Ordinary rows defaultNULL. A newly transferred direct report keeps its existing invitation source binding when PENDING and records this trusted deactivation action ID. The old edge ends MANAGER\_DEACTIVATED; the new edge is ACTIVE/PENDING as appropriate. The owning policy verifies action\_type=DEACTIVATE\_USER,action.target\_user\_id=old manager,action.recipient\_user\_id=new parent and the actual transition; this reference does not grant permission or waive current recipient eligibility. Later explicit reparent replaces/clears this provenance. Insert the uncommitted action row before linked edges as needed,with all final effects validated before the single transaction commits; failure rolls everything back.

## 18 October 2026 — protected-continuity relevance and retained placement

Apply the central protected-administration relevance rule to each complete mutation. A change proven unable to reduce any eligible administrator path need not run the survivor check. A pure Sales-role change with none of the central 14 anti-lockout permissions is irrelevant only when no other part of the mutation affects protected eligibility or an administrator path.

Do not use a role-name-only exemption. Account eligibility changes, relevant permission mappings/assignments, and non-protected roles carrying anti-lockout permissions remain relevant. If irrelevance cannot be proven, take security:protected-administration and perform the survivor check before writing. Protected-target caller provenance and ordinary permission/fresh-MFA checks still apply even when a survivor check is irrelevant.

Role-only user updates strictly revalidate the retained manager against the proposed position and hierarchy policy; no implicit exemption or silent report movement.

## 18 October 2026 — unknown role is continuity-relevant

A missing or unresolved role is not proof that a mutation is irrelevant. The shared relevance helper must conservatively return relevant/unknown-as-relevant, so the caller enters the established protected-administration lock and survivor-validation path. Never infer an empty permission set or skip continuity checks from a failed lookup. Dependency failures propagate their documented error; they are not irrelevance.

This does not mean that a missing role is eligible or that an operation may proceed after merely acquiring the lock. The authoritative mutation/survivor logic must reject or fail safely when required evidence cannot be resolved. Preserve existing endpoint semantics for a genuinely absent requested resource; an unexpected dangling persisted reference is an integrity fault under the central policy. No dirty reads, manufactured survivor or allow-on-error fallback.

Test the shared helper for missing role, ordinary proven-irrelevant role, non-protected role carrying anti-lockout permissions and dependency failure. Cover at least one affected shared Authorization caller in addition to Edit. A previously read role does not justify leaving the shared helper permissive for other flows.

## 27 October 2026 — My Team workload: no target zeros (D1) and assignedTenants (D2)

**D1. No target zeros; team routes stay unregistered.** The approved “no fake zeros” contract of 3.4.12.1, 3.5.3.13 and 3.5.3.14 stands. incompleteTargets and overdueTargets are never 0 merely because Sales CRM has no acquisition-target model or implemented query; zero is valid only when an authoritative, implemented query succeeds and finds no matching targets. Membership, hierarchy, visibility and other independently implemented components are kept and tested; unconditional target-count defaults are removed; both HTTP routes stay unregistered and NOT STARTED as end-to-end contracts, with completed internal components recorded separately; specifications are not amended and routes are not marked BUILT on the basis of zeros. Exposing My Team before target management exists needs a separate staged-release proposal that represents target capability as unavailable and defines the frontend behaviour, approved as a contract amendment; PARTIAL documentation alone is insufficient.

**D2. assignedTenants on Get My Team Summary.** An integer count of distinct tenantId values currently owned by members of the authorized MY\_TEAM cohort (caller plus permitted direct and indirect reports). Counts ACCEPTED, non-archived prospects with effective current ownership; excludes pending proposed ownership, unassigned prospects, historical owners and rejected or withdrawn submissions; each tenant once across the cohort, never a sum of per-user counts. It measures banks covered through CRM ownership, not operationally activated bank tenants. It ignores table search, pagination and filters; authorization and cohort boundaries are unchanged. 0 only when the authoritative query succeeds and finds none; a dependency failure is the documented unavailable error (503/3010), never zero. Published in 3.5.3.14 sections 4, 9, 10 and 17 and 3.4.12.1 sections 3, 4 and 8. This addition does not unblock the team routes: the target workload remains a separate release prerequisite.

Implementation: PR #135 (feat/my-Team into dev). Repository record: docs/decisions/2026-10-27-my-team-workload.md.

## 29 October 2026 — My Team ships now (supersedes D1 above and the My Team cohort rules in sections 12 and 13)

**D3. Release.** List My Team (3.5.3.13) and Get My Team Summary (3.5.3.14) are registered and ship now, status PARTIAL. incompleteTargets, overdueTargets and the summary overdueTargets are an interim 0 until Release 5 builds acquisition targets (PO-approved stop-gap; ownership, bank names and membership are real). A failed ownership or bank lookup is still 503/3010. Real targets are bridged in Release 5 without changing the response shape.

**D4. Team membership.** Super Admin: self plus every Sales descendant. Sales Head: self, all direct and indirect reports and the person they report to. Sales Manager: self, all reports and the person they report to. Sales Executive: self, their reporting manager and their same-position peers. A Head or Manager does not see peers or other branches. This replaces the self-only Executive and own-subtree rules.

**D5. No masking and the full design.** Phone and email are shown to every member of the team. Each row also carries state, assignedBanks (owned bank names, \[\] until assigned) and directReports (direct reports in the caller's team), and omits allowedActions and pendingInvitationId.

Implementation: branch feat/my-Team. Repository record: docs/decisions/2026-10-29-my-team-release.md.

# 7 December 2026 - Sales Team shows the whole organisation of the caller's Sales Head (supersedes the My Team cohort rules in sections 12 and 13 and the 29 October 2026 section above)

PO-approved 2026-12-07 (docs/decisions/2026-12-07-sales-team-head-organisation.md). The Release 1 directory rules are confirmed unchanged: every Sales role reads the whole Sales directory (USER.READ), and acting stays downline-only (Super Admin invites every Sales role, a Sales Head invites Managers and Executives, a Sales Manager invites Executives, a Sales Executive cannot invite, update or deactivate). Only the My Team cohort changes. A Super Admin's team is themself and every Sales descendant. A Sales Head, Manager or Executive receives the whole organisation of their Sales Head: the Head (the caller, or the nearest Sales Head above them) and every Sales descendant of that Head, themself included. Everyone under one Head therefore receives the same team; another Head's organisation and the Super Admin are not in it. A caller with no Sales Head above them receives themself and their own Sales descendants. Peers and "the person they report to" no longer define the team. See 3.5.3.13, 3.5.3.14 and 3.4.12.1 for the amended contracts.
