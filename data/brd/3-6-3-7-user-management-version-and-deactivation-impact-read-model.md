---
pageId: "117899265"
title: "3.6.3.7. User Management Version and Deactivation Impact Read Model"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-18T11:25:05.366Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117899265/3.6.3.7.+User+Management+Version+and+Deactivation+Impact+Read+Model"
parentId: "112295962"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.3. User Management"]
modules: ["auth","users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.3.7. User Management Version and Deactivation Impact Read Model

**Table of Contents**

> **Info**
>
> Approved user-lifecycle design on 2026-10-18

## 1\. Model type and purpose

Logical User Management Version and Deactivation Impact model. No preview table or new secret. Describes core resource version,source-versioned transfer impact and role/reporting simulation.

## 2\. Published core representation

```typescript
interface UserDetailDto {
 userId:string;employeeCode:string|null;firstName:string;middleName:string|null;lastName:string;displayName:string;
 email:string;countryCode:string|null;mobileNumber:string|null;avatar:{url:string;updatedAt:string}|null;
 primaryRole:{roleId:string;roleCode:string;name:string};
 department:{departmentId:string;departmentCode:string;name:string;status:'ACTIVE'|'INACTIVE'}|null;
 reportingManager:{userId:string;displayName:string;positionCode:string}|null;
 joinedAt:string|null;dateOfJoining:string|null;
 status:'INVITED'|'REGISTERED'|'ACTIVE'|'INACTIVE'|'LOCKED'|'SUSPENDED'|'DEACTIVATED';
 directoryStatus:'PENDING'|'ACTIVE'|'INACTIVE';
}
```

- GET core user detail returns one strong quoted ETag over the complete core management representation and relevant owning versions (Identity contact/lifecycle, business profile, current reporting/parent display, Department and primary/role display). It is an opaque um1.<base64urlSHA256> state validator, not a body-hash/weak tag, authentication token or client rowVersion.

- PATCH and Deactivate require If-Match: missing428/3017; malformed/weak/repeated400/0001; stale412/3022. Compare against authoritative re-read after entry authorization and locks. Stale retries fail before no-op recognition.

- Deactivation preview is a passive GET, with no receipt write/session renewal. Return the target managementVersion,recipient,full counts,blockers and dp1.<base64urlSHA256> previewVersion.

- Hash a canonical versioned impact snapshot:actorId,targetId,target management state,recipient identity/eligibility versions,all direct-report IDs/versions/pending-plan versions,all personally owned bank/target IDs and versions or a provider's proven equivalent owner-generation stamp. Counts alone are insufficient. Never return raw fingerprint inputs/large ID arrays.

- Preview fingerprint is unsigned and stateless; no new signing secret/table/expiry claim. It proves neither issuance nor permission. A client-supplied hash cannot bypass current authorization or exact server recomputation. Any material change requires a new preview409/3025 even when counts remain equal.

- Every CRM assignment/transfer/reporting writer must participate in the same affected-owner/hierarchy lock/fencing protocol. Acquire user gates in sorted order,Department catalogue if needed,hierarchy,protected-administration,Authorization gates,then CRM owner/record gates in stable order. If discovered impact changes the lock set, rollback and bounded restart under the existing protocol.

- Keep the entire action in one SQL UOW; adapters using incompatible stores cannot claim distributed atomicity. Such a provider choice needs a separately approved durable orchestration design before exposure. No app mutex held across remote provider I/O.

## 3\. Impact source schema

| Source | Required identity/version input | Owner |
| --- | --- | --- |
| Target account | userId,current lifecycle/contact row version | Identity |
| Profile/role/Department | profile row version,current primary position and authoritative role/delegation/protected state | User Management/Authorization |
| Recipient | actual parent ID,current eligibility and profile/Identity versions | Identity/User Management/Authorization |
| Reports | complete current direct ACTIVE/PENDING IDs,edge versions and source invitation-plan versions | User Management/Identity |
| Personal portfolio | all directly current-owned tenant/prospect IDs+ownership versions or proven equivalent generation | Sales CRM |
| Incomplete targets | complete incomplete target IDs+versions/original dates/completion state | Sales CRM |
| Acting authority | current actor/session/scoped permission/freshness; recomputed on command | Identity/Authorization |

## 4\. Canonical hash, replay and revalidation

Version schema1 uses stable key names,sorted UUID sets,UTC timestamps,database version bytes represented consistently and explicit nulls. SHA256 digest is base64url without padding. Prefix um1. for core management version and dp1. for impact. If-Match carries quoted um1.; previewVersion is the unquoted dp1. body value. Match exact supported form; reject unknown versions/malformed encodings400/0001. Compute over complete records,not only counts. Recompute under authoritative locks before command; not an issuance/permission proof. No server-side preview receipt,TTL or signed-token claim.

## 5\. Simulation and actor rules

| Actor with current scoped permission | View | Edit / Deactivate |
| --- | --- | --- |
| Super Admin | All Sales users; self/root profile by separate self/team read policy | Other Sales users across the organisation; root/self-deactivation not permitted |
| Sales Head | All Sales users, including peers | Managers/Executives in own downline only |
| Sales Manager | Own downline; self through TEAM.READ self ownership | Own reporting Executives only |
| Sales Executive | Own user through TEAM.READ+ownership; no generic directory | No administrative edits or deactivation |
| Other/non-Sales-only | No new Sales visibility | No new administrative authority |

Current grants and business scope both apply; role names/profile labels alone are not authority. Multi-role actors may use an independently eligible current path, but peer directory visibility never grants edit/transfer rights. Generic directory authority is USER.READ; own/team profile reads may instead use TEAM.READ with the same self/subtree policy. Unauthorized/absent target details use404/3001 after entry authority, without existence disclosure. Missing operation authority403/2008.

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

## 6\. Concurrency and CRM boundary

Read-only preview may observe a changing source and is advisory. Commit acquires current shared owner/hierarchy gates and repeats impact discovery; changed state412/3022 or impact409/3025 requires refreshed confirmation. Every ownership writer fences both old/new owners and checks account eligibility. Same-count mutations must alter the impact generation. No distributed-transaction assumption over Cosmos/external providers. If one SQL UOW cannot cover authoritative owners,exposure waits for a separately approved durable orchestration model.

Default1000/hard10000 synchronous transfer items; return plan blocker/409/3026 beyond configured capacity,not partial pages. This is a safety bound,not permission to silently truncate records or add async transfers.

## 7\. Tests and examples

- Real permission/actor matrix including Head peer-view but no peer edit,Manager own Executive,Executive self-view,non-Sales denial,multi-role authority and safe target disclosure.

- Immutable/unknown inputs,pair phone normalization,name bounds,target lifecycle,current no-op versus stale If-Match,ambiguous primary assignment and preservation of secondary roles.

- Role/parent simulation,preferred/fallback manager rules,existing-report incompatibility,pending source-plan migration,cycle prevention and no portfolio movement on Edit.

- Preview/commit races:same counts with changed IDs,manager/account deactivation,new assignments,report changes,rule revocation; one compatible winner and complete rollback.

- Session/refresh/challenge invalidation,login blocked after deactivation,protected administrator survivor races,dates/completion credit preserved.

- Concurrent exact replay/body conflict,failed Audit/CRM rollback,one action row/event set per real success. Real SQL lock-order and actual CRM atomicity/provider tests before exposure.

- Swagger DTO/error appCode enums and one JSON per code/status; measure queries and transaction volume. Local validation,CI,migrations and providers are separate gates.

```json
{
  "managementVersion": "um1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "previewVersion": "dp1.BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBA",
  "impact": {
    "currentAssignedTenants": 4,
    "incompleteTargets": 2,
    "directReports": 0
  },
  "eligible": true
}
```

## Related lifecycle specifications and implementation boundaries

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
| 3.6.3.7. User Management Version and Deactivation Impact Read Model | Logical version/impact model |
| 3.4.12.2. Sales Ownership Transfer Contract for User Deactivation [[3.4.12.2. Sales Ownership Transfer Contract for User Deactivation]] | Future CRM transfer adapter contract |

3.5.3.0 §14 approved lifecycle decisions [[3.5.3.0. Create User and Department Contract Decisions]]; constants/errors/Audit [[3.3.4.1. User Management Code Constants]]; non-secret limits [[3.3.4.2. User Management Non-Secret Configuration]]; owning utilities and exact replay order [[3.4.4.2. User Management Module Utilities and Contracts]]; AuthorizationI2 USER_UPDATE extension [[3.5.2.I2. Validate Role Assignment Contract Specification]]. Core lifecycle APIs are reported implemented locally; Preview, Deactivate and Assigned Tenants remain NOT STARTED/unexposed.

Protected targets retain central policy: a Head/Manager may not administer a target with an effective protected SUPER\_ADMIN grant merely because their primary Sales position is lower. Authorization verifies eligible protected-administrator caller provenance where applicable, plus fresh MFA and the survivor rule, before any eligibility-reducing change. No caller/body/env bypass. Root/self administrative mutation is outside these Sales management actions.

A primary Sales-role edit uses a new trusted internal operationPurpose USER\_UPDATE, fixed to USER.UPDATE, with targetUserId required and one supported Sales-role/PLATFORM plan. It reuses current delegation/protected policy,simulates final hierarchy and revalidates in the caller SQL UOW. Authorization replaces only the unambiguous old primary assignment; preserves unrelated grants and old validity-window bounds; never converts a temporary grant to permanent. USER\_UPDATE is not an assignment source type: use existing ADMIN\_ASSIGNMENT provenance with the owning approved action reference. No free permission string,public purpose override or broad ASSIGNMENT.CREATE/REVOKE grants are added to Sales roles.

Management-version wire syntax is exactly a quoted um1. plus canonical base64url encoding of32 SHA256 bytes (43 unpadded characters). Preview body is dp1. plus the same canonical length. Reject wildcard,weak,multiple tags and noncanonical encodings. A no-op still requires a current tag. Middle-name empty/whitespace input normalizes to null; first/last names cannot be empty.

## Explicit deactivation reassignment provenance

Deactivation reassignment is an explicit approved transition to the deactivated person's actual parent, not an invitation picker fallback. Another eligible sibling Manager does not redirect these reports elsewhere. Existing allowed role ancestry,scope,cycle,recipient and protected policies still apply. For a transferred pending invitee, activation validates the current recipient and the trusted deactivation placement provenance; it must not reject the approved direct-to-Head/root placement solely because another intermediate manager exists. Never accept a client claim that an intermediate is unavailable.

Add nullable placement\_action\_id on user\_reporting\_lines,FK to user\_management\_actions.action\_id (NO ACTION). Ordinary rows defaultNULL. A newly transferred direct report keeps its existing invitation source binding when PENDING and records this trusted deactivation action ID. The old edge ends MANAGER\_DEACTIVATED; the new edge is ACTIVE/PENDING as appropriate. The owning policy verifies action\_type=DEACTIVATE\_USER,action.target\_user\_id=old manager,action.recipient\_user\_id=new parent and the actual transition; this reference does not grant permission or waive current recipient eligibility. Later explicit reparent replaces/clears this provenance. Insert the uncommitted action row before linked edges as needed,with all final effects validated before the single transaction commits; failure rolls everything back.

## 18 October 2026 — Identity contact version and management ETag clarification

users.contact\_version is INT NOT NULL DEFAULT 0 with CHECK (contact\_version >= 0). Identity owns this concurrency value. Every actual change to managed first/middle/last names or canonical phone increments it in the same SQL statement as the contact write; case-only changes count. Compare normalized values with case-sensitive/binary semantics rather than relying on the database's case-insensitive equality. Exact normalized no-op changes nothing.

Login, session activity, status-only, email-only and MFA-only changes do not increment contact\_version. It is not an editable field, public DTO property or access-token claim and is not exported in the published Identity read views. Preserve the value on seed reruns; do not reset it to zero. Exhaustion must fail safely without wrapping.

The quoted strong um1. validator uses deterministic canonical JSON, SHA-256 and canonical base64url. Inputs include contact\_version, current status, activatedAt, email, profile and Department versions, primary-role display/version where rendered, primary assignment ID/version or explicit NONE/AMBIGUOUS/NOT\_APPLICABLE marker, current PENDING/ACTIVE reporting-line ID/version and manager ID or absent marker, and the manager contact/profile versions needed by the representation. Include all remaining source values/versions that affect the core representation. Do not hash users.row\_version: login must not invalidate an Edit.

Re-read and compare inside the published transaction/gates. A contact change followed by restoration still invalidates the old validator. Status and other relevant current state remain inputs even though they do not increment contact\_version. This is a current-state precondition, not a security token; authorization and hierarchy eligibility are always revalidated.

## 18 October 2026 — protected-continuity relevance and retained placement

Apply the central protected-administration relevance rule to each complete mutation. A change proven unable to reduce any eligible administrator path need not run the survivor check. A pure Sales-role change with none of the central 14 anti-lockout permissions is irrelevant only when no other part of the mutation affects protected eligibility or an administrator path.

Do not use a role-name-only exemption. Account eligibility changes, relevant permission mappings/assignments, and non-protected roles carrying anti-lockout permissions remain relevant. If irrelevance cannot be proven, take security:protected-administration and perform the survivor check before writing. Protected-target caller provenance and ordinary permission/fresh-MFA checks still apply even when a survivor check is irrelevant.

Role-only user updates strictly revalidate the retained manager against the proposed position and hierarchy policy; no implicit exemption or silent report movement.
