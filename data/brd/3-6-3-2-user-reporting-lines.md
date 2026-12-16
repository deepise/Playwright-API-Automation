---
pageId: "112689155"
title: "3.6.3.2. User Reporting Lines"
spaceKey: "MIDAS"
version: 11
lastModified: "2026-11-02T03:30:58.909Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/112689155/3.6.3.2.+User+Reporting+Lines"
parentId: "112295962"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.3. User Management"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.3.2. User Reporting Lines

**Table of Contents**

> **Info**
>
> Approved create-user amendment — 2026-10-17

> **Info**
>
> Design-first effective reporting contract; flexible allowed ancestry supersedes strict adjacent-only hierarchy.

## 1\. Entity Name

```text
user_reporting_lines
```

## 2\. Purpose

Keep pending/effective primary manager relationship and immutable ended history independently from Identity status or Authorization grants.

## 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| user\_reporting\_line\_id | UNIQUEIDENTIFIER | 16 bytes | Yes | No | — | Yes | No | NEWSEQUENTIALID() | Immutable relationship ID |
| user\_id | UNIQUEIDENTIFIER | 16 bytes | No | No | user\_business\_profiles.user\_id | No | No | — | Reporting child |
| manager\_user\_id | UNIQUEIDENTIFIER | 16 bytes | No | No | user\_business\_profiles.user\_id | No | No | — | Actual eligible parent/root identity |
| status | VARCHAR(20) | 20 | No | No | — | No | No | PENDING | PENDING / ACTIVE / ENDED |
| valid\_from | DATETIME2(3) | — | No | No | — | No | Yes | NULL | Effective start; NULL for pending or cancelled-before-effective |
| valid\_until | DATETIME2(3) | — | No | No | — | No | Yes | NULL | Exclusive effective end; no independent future scheduling in slice |
| source\_type | VARCHAR(30) | 30 | No | No | — | No | No | — | INVITATION / ADMIN\_CHANGE / BOOTSTRAP |
| source\_id | UNIQUEIDENTIFIER | 16 bytes | No | No | Logical owner reference | No | Yes | NULL | Invitation ID when source INVITATION; trusted provenance |
| placement\_action\_id | UNIQUEIDENTIFIER | 16 bytes | No | No | user\_management\_actions.action\_id; NO ACTION | No | Yes | NULL | Trusted deactivation reassignment provenance; never client-supplied |
| end\_reason | VARCHAR(50) | 50 | No | No | — | No | Yes | NULL | Standardized termination reason |
| ended\_at | DATETIME2(3) | — | No | No | — | No | Yes | NULL | Terminal transition time; also records pending cancellation |
| ended\_by | UNIQUEIDENTIFIER | 16 bytes | No | No | Identity.users actor | No | Yes | NULL | Trusted actor/system policy |
| created\_at | DATETIME2(3) | — | No | No | — | No | No | SYSUTCDATETIME() | UTC creation |
| created\_by | UNIQUEIDENTIFIER | 16 bytes | No | No | Identity.users actor | No | Yes | NULL | Trusted actor |
| updated\_at | DATETIME2(3) | — | No | No | — | No | No | SYSUTCDATETIME() | Last lifecycle update |
| updated\_by | UNIQUEIDENTIFIER | 16 bytes | No | No | Identity.users actor | No | Yes | NULL | Trusted actor |
| row\_version | ROWVERSION | 8 bytes | No | No | — | No | No | Database-generated | Concurrency |

## 4\. Example Relationships

| Child | Parent | When allowed |
| --- | --- | --- |
| Head | Actual Super Admin root | Normal |
| Manager | Head | Preferred |
| Manager | Super Admin root | No eligible Head in authorized placement branch |
| Executive | Manager | Preferred |
| Executive | Head | No eligible Manager |
| Executive | Super Admin root | Neither eligible Head nor Manager |

## 5\. Hierarchy Policy

> **Info**
>
> Current design decision: reporting levels may be skipped when no eligible intermediate manager exists in the authorized placement branch. Supersedes the earlier strict four-level-only implementation instruction. Design publication does not verify code, migrations or CI.

| Target primary position | Preferred parent | Allowed fallback |
| --- | --- | --- |
| SALES\_HEAD | PLATFORM\_ADMIN (actual eligible SUPER\_ADMIN user) | None; root required |
| SALES\_MANAGER | SALES\_HEAD | PLATFORM\_ADMIN if no eligible Head in placement branch |
| SALES\_EXECUTIVE | SALES\_MANAGER | SALES\_HEAD if no eligible Manager; PLATFORM\_ADMIN if neither eligible Manager nor Head |

- Availability is evaluated within the actor-authorized placement branch and chosen ancestor, not unrelated platform-wide existence. An inactive/ineligible intermediate does not force assignment to it.

- Nearest eligible parent is the default and fallback requires authoritative availability checks; a client cannot assert that no managers exist.

- No automatic reparenting when a new intermediate joins. Explicit authorized reporting-line change closes old history and opens new line.

- User can have multiple Authorization roles but one primary business Sales position. Reporting parent never supplies role grants.

- Authorization permission, delegation rule, scope witness and business placement policy all pass independently. Super Admin reporting root is an actual eligible user ID, not a role code or fabricated record.

- Internal invitation creates PENDING reporting intent in shared UOW; activation revalidates manager and fallback eligibility before ACTIVE. If a newly available intermediate changes eligibility, do not silently reparent; require explicit reviewed reassignment.

- Concurrent selection/create/activation/reparent serialize on stable organization/branch hierarchy coordination plus consistent affected-user lock order; version/fallback availability must be revalidated within commit.

- Tenant/prospect creation by authorized Super Admin/Head/Manager/Executive starts unassigned: created\_by is provenance, not owner/target. Later assignment does not change reporting lines.

## 6\. Lifecycle

- Invite creates PENDING relationship with source invitationId and valid\_from=NULL.

- Activation revalidates current manager, actor/source plan and fallback availability; sets ACTIVE and valid\_from=activation UTC atomically with Identity/Authorization transition.

- If manager/policy changed, fail safely and require explicit correction; do not silently choose another parent.

- Reinvite/revoke closes obsolete PENDING relation as ENDED with ended\_at/reason; no historical resurrection.

- Reparent closes old ACTIVE line with exclusive valid\_until and creates new ACTIVE line at same UTC boundary; one protected transaction.

- Root PLATFORM\_ADMIN has no parent row.

## 7\. SQL Constraints and Indexes

```sql
CHECK(user_id <> manager_user_id)
CHECK(status IN ('PENDING','ACTIVE','ENDED'))
// State checks: ACTIVE requires valid_from, valid_until/ended_at/end_reason NULL;
// PENDING requires valid_from/valid_until/ended_at/end_reason NULL;
// ENDED requires ended_at/end_reason; effective previous line has valid_until >= valid_from.
CREATE UNIQUE INDEX UX_user_reporting_lines_current ON user_reporting_lines(user_id) WHERE status <> 'ENDED';
CREATE INDEX IX_user_reporting_lines_manager ON user_reporting_lines(manager_user_id,status,user_id);
CREATE INDEX IX_user_reporting_lines_history ON user_reporting_lines(user_id,valid_from,valid_until);
CREATE INDEX IX_user_reporting_lines_source ON user_reporting_lines(source_type,source_id);
```

Validate exact SQL syntax against SQL Server migration tooling. Recursive cycle and historical interval-overlap prevention require protected application/SQL concurrency logic beyond simple FK/check constraints.

## 8\. Concurrency and Query Semantics

Use organization/placement-branch hierarchy gate covering manager eligibility, position changes, activation and reparent; acquire affected user locks in consistent stable order. Revalidate nearest-manager availability at commit. No stale selector cache as authority. Current ACTIVE path traversal must terminate at eligible actual root; bounded depth/cycle failures refuse. Historical paths use effective timestamps, not current manager overwrite.

## 9\. Authorization Boundary

Reporting relation is business placement and a resource policy input. Authorization still evaluates current operation permission, associated scope witness, delegation and assurance. PLATFORM scope cannot make every branch eligible. A role grant alone cannot supply a trusted reporting line.

## 10\. Audit and Security

Retain source/actors/effective times and registered durable change events; no credentials/contact duplication. Scoped history read; never expose foreign downline counts. Directory reads cannot mutate reporting state.

## 11\. Jobs and Retention

No automatic reparenting or hierarchy cron in initial slice. Invitation/account transitions explicitly close obsolete intent. Operational cleanup does not remove required business history or determine eligibility.

## 12\. Tests and Developer Guidelines

- All six allowed parent pairs; prefer nearest eligible; unrelated branch availability does not block fallback.

- No self/cycle/upward-role misuse or peer Manager→Manager relation.

- One current PENDING/ACTIVE line; no temporal history overlap under concurrent writes.

- No active access from pending line; concurrent manager deactivation/activation handled.

- Adding intermediate later preserves existing relation until explicit change.

- SQL rollback leaves no partial Identity/Authorization/User Management/Notifications state.

User Business Profiles [[3.6.3.1. User Business Profiles]]

Constants and parent policy [[3.3.4.1. User Management Code Constants]]

## Additional state constraints

source\_type=INVITATION requires source\_id. ENDED rows retain ended\_at/end\_reason; pending cancellation keeps valid\_from/valid\_until NULL. An ACTIVE relation ended within the same millisecond may have zero-length historical interval; retain it as history, never active authority. Future-dated reporting schedules are outside this slice.

## Authorized placement branch definition

A placement branch is a server-resolved reporting-tree context, not a tenant/region/branch scope and not a client assertion. A Sales Head’s ordinary placement context contains the Head and their current eligible reporting descendants; a Sales Manager places Executives under themselves. Super Admin may choose an eligible parent across authorized Head branches; their context is not limited to a Sales-only subtree, and no client-supplied manager ID creates authority.

For a proposed fallback parent, test for eligible intermediate levels inside that selected ancestor’s authorized branch. A Head with no eligible Manager may directly receive a Executive even if other Heads have Managers. An administrator root fallback requires absence of the applicable eligible intermediate levels within that root’s authorized branch; the caller cannot manufacture an empty sub-branch to skip an available level. Use ACTIVE effective reporting lines, current Identity eligibility and compatible current role grants, not profile position alone. Include the proposed parent in the context; an inviter-only subtree interpretation must not exclude eligible administrator ancestors. Never silently reparent existing or pending users. Revalidate availability and source placement within the SQL transaction and serialize against hierarchy changes.

## Owned Audit transition mapping

Use the explicit USER\_MANAGEMENT\_AUDIT\_EVENT\_TYPE catalogue in 3.3.4. Profile creation/update and reporting-line creation/activation/end are separate transitions, accepted durably with the business write. No immutable event per directory read or no-op retry. The shared Audit adapter must validate the exact producer name and category mapping before merge.

## Department gate and unchanged reporting semantics

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

Department selection does not create a reporting edge or role grant. Preserve one current reporting line, source invitation provenance, active/ended history and current branch-aware fallback. No automatic hierarchy job or manager chosen from the caller’s own seniors.

## Directory and self-inclusive team read hierarchy

- One member is one userId, counted once, independent of the number of access roles. The primary business position is the KPI classification; roles are not counted as people. Directory contains Sales positions only. My Team is UNION(caller, current reporting descendants), excluding bank users and unrelated support profiles. Only a Super Admin caller contributes PLATFORM\_ADMIN/root to that team's total; do not fabricate a root for a Sales user.

- Current ACTIVE and PENDING reporting edges participate in read-only discovery. PENDING means an outstanding placement intent, not effective permissions; expired invitation links do not silently remove that placement. Revoked/superseded ENDED pending placements do not participate.

- Retain inactive members in authorized reads. If no current edge exists, the latest effective historical edge ended specifically USER\_DEACTIVATED may serve as their read-only placement until an explicit newer placement supersedes it. Never resurrect an ended revoked invitation edge or an older branch after reassignment. This read rule grants no manager, invitation or mutation authority.

- Use bounded recursive traversal with cycle/depth integrity detection; repeated user IDs are deduplicated, and corrupt graphs return500/0000 with integrity telemetry. Do not silently truncate a subtree or change its manager.

- Search, role, reporting-manager and status filters intersect the authorized cohort before count/order/paging. reportingManagerUserId means direct parent equality, not subtree expansion. My Team establishes the full caller subtree first. A well-formed filter matching no authorized member returns an empty page; filters cannot broaden visibility.

- KPIs always use the unfiltered authorized cohort, including Pending/Active/Inactive accounts. Summary endpoints reject table search/filter/page parameters400/0001. List meta.total counts filtered rows. KPI cards remain unchanged when table filters change.

- Related summaries and list requests may observe different moments. Each response states evaluatedAt; never promise one snapshot across separate HTTP calls. Within a directory response counts and membership use one SQL statement over the same rowset, including an anchor total on empty pages.

This is a read-only membership projection, not a relaxation of current manager eligibility or invitation/role-removal mutation gates. Use current edges first; the specific retained USER\_DEACTIVATED last placement supports inactive-row visibility only. Cycles, orphan paths or inconsistent current placements must fail with integrity telemetry; never infer manager from created\_by.

3.6.3.5 Directory and Team Read Model [[3.6.3.5. User Directory and Team Read Model]] and 3.5.3.13 My Team [[3.5.3.13. List My Team API Specification]] define exact traversal and filters.

## Current-child precedence and unplaced directory records

The Super Admin/Head Sales directory contains otherwise valid Sales primary-position profiles even without a current reporting edge; return reportingManager=null. A revoked/expired invitation does not delete the identity/profile. Manager-downline and My Team descendants require the documented current or narrowly retained inactive read path; no path means no descendant membership. My Team still includes its caller. Absence of a reporting edge is not a missing Identity-row integrity error.

Current child edges always win. Retaining an inactive Manager's own last USER\_DEACTIVATED placement is read-only and never resurrects their former children. If the owning deactivation workflow reparents Executives to a Head, traverse those new Head edges and ignore ended Manager edges. No reparent/target-transfer workflow is introduced by this read batch. Business profile membership/display is independent from secondary access roles; a member does not silently disappear when their access role ends, while callers still need current authority.

Read traversal does not implement deactivation or automatic transfer. Test Manager's retained inactive row and reparented Executives independently; historical child edges cannot pull those Executives back into the former branch.

## Explicit deactivation reassignment and edit simulation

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

Use existing ADMIN\_CHANGE/INVITATION source semantics; add end-reason MANAGER\_DEACTIVATED for a child's old edge closed because its parent is deactivated. The target's own edge ends USER\_DEACTIVATED. New direct-report edges use the trusted action/invitation provenance and state ACTIVE or PENDING as appropriate; preserve original historical intervals. A pending reassignment updates its source-bound invitation plan through the owner before later activation. No automatic eligibility fallback or hierarchy cron.

- GET core user detail returns one strong quoted ETag over the complete core management representation and relevant owning versions (Identity contact/lifecycle, business profile, current reporting/parent display, Department and primary/role display). It is an opaque um1.<base64urlSHA256> state validator, not a body-hash/weak tag, authentication token or client rowVersion.

- PATCH and Deactivate require If-Match: missing428/3017; malformed/weak/repeated400/0001; stale412/3022. Compare against authoritative re-read after entry authorization and locks. Stale retries fail before no-op recognition.

- Deactivation preview is a passive GET, with no receipt write/session renewal. Return the target managementVersion,recipient,full counts,blockers and dp1.<base64urlSHA256> previewVersion.

- Hash a canonical versioned impact snapshot:actorId,targetId,target management state,recipient identity/eligibility versions,all direct-report IDs/versions/pending-plan versions,all personally owned bank/target IDs and versions or a provider's proven equivalent owner-generation stamp. Counts alone are insufficient. Never return raw fingerprint inputs/large ID arrays.

- Preview fingerprint is unsigned and stateless; no new signing secret/table/expiry claim. It proves neither issuance nor permission. A client-supplied hash cannot bypass current authorization or exact server recomputation. Any material change requires a new preview409/3025 even when counts remain equal.

- Every CRM assignment/transfer/reporting writer must participate in the same affected-owner/hierarchy lock/fencing protocol. Acquire user gates in sorted order,Department catalogue if needed,hierarchy,protected-administration,Authorization gates,then CRM owner/record gates in stable order. If discovered impact changes the lock set, rollback and bounded restart under the existing protocol.

- Keep the entire action in one SQL UOW; adapters using incompatible stores cannot claim distributed atomicity. Such a provider choice needs a separately approved durable orchestration design before exposure. No app mutex held across remote provider I/O.

## Deactivation placement schema and activation provenance

Deactivation reassignment is an explicit approved transition to the deactivated person's actual parent, not an invitation picker fallback. Another eligible sibling Manager does not redirect these reports elsewhere. Existing allowed role ancestry,scope,cycle,recipient and protected policies still apply. For a transferred pending invitee, activation validates the current recipient and the trusted deactivation placement provenance; it must not reject the approved direct-to-Head/root placement solely because another intermediate manager exists. Never accept a client claim that an intermediate is unavailable.

Add nullable placement\_action\_id on user\_reporting\_lines,FK to user\_management\_actions.action\_id (NO ACTION). Ordinary rows defaultNULL. A newly transferred direct report keeps its existing invitation source binding when PENDING and records this trusted deactivation action ID. The old edge ends MANAGER\_DEACTIVATED; the new edge is ACTIVE/PENDING as appropriate. The owning policy verifies action\_type=DEACTIVATE\_USER,action.target\_user\_id=old manager,action.recipient\_user\_id=new parent and the actual transition; this reference does not grant permission or waive current recipient eligibility. Later explicit reparent replaces/clears this provenance. Insert the uncommitted action row before linked edges as needed,with all final effects validated before the single transaction commits; failure rolls everything back.

```sql
ALTER TABLE dbo.user_reporting_lines ADD placement_action_id UNIQUEIDENTIFIER NULL;
ALTER TABLE dbo.user_reporting_lines ADD CONSTRAINT FK_user_reporting_line_placement_action
 FOREIGN KEY(placement_action_id) REFERENCES dbo.user_management_actions(action_id);
-- Create user_management_actions before adding this FK. SQL Server default NO ACTION.
-- Cross-row action type/old manager/new recipient consistency is enforced by the owning UOW policy.
```

## 18 October 2026 — explicit Edit reparent provenance

An authorized ACTIVE Edit reparent closes the previous reporting line with SUPERSEDED at the same UTC instant the new ACTIVE line starts. The new line has source\_type = ADMIN\_CHANGE and source\_id = the successful User Management action ID. placement\_action\_id remains NULL for ordinary Edit; it is reserved for the separately approved deactivation reassignment proof. Insert the action and linked changes in the same unit of work. No role-only or contact-only no-op creates a replacement edge.
