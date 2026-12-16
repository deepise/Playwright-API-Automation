---
pageId: "117309546"
title: "3.4.12.2. Sales Ownership Transfer Contract for User Deactivation"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-31T21:07:47.987Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117309546/3.4.12.2.+Sales+Ownership+Transfer+Contract+for+User+Deactivation"
parentId: "6815747"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.12. Sales / CRM Service"]
modules: ["auth","users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.12.2. Sales Ownership Transfer Contract for User Deactivation

**Table of Contents**

> **Info**
>
> Approved user-lifecycle design on 2026-10-18

## 1\. Contract owner and scope

Sales CRM-owned assignment display and ownership-transfer contracts for User Management deactivation. No stop-gap physical CRM model is chosen here. Existing3.4.12.1 workload counts remain separate. The authoritative prospect/target/ownership/transfer entity design must be published before implementing these adapters.

## 2\. Typed ports

```typescript
interface UserOwnershipTransferPort {
 preview(input:{principal:AuthenticatedPrincipal;targetUserId:string;recipientUserId:string|null}):
  Promise<{currentAssignedTenants:number;incompleteTargets:number;
   impactGeneration:string;transferItems:number;evaluatedAt:string}>;
 transferInTransaction(uow:SqlUnitOfWork,input:{
  principal:AuthenticatedPrincipal;targetUserId:string;recipientUserId:string;
  expectedImpactGeneration:string;actionId:string;
 }):Promise<{transferredTenants:number;transferredTargets:number}>;
}
interface AssignedTenantsQueryPort {
 list(input:{principal:AuthenticatedPrincipal;targetUserId:string;page:number;limit:number}):
  Promise<{items:Array<{tenantId:string;name:string}>;total:number;evaluatedAt:string}>;
}
// All user IDs are trusted orchestrator selectors,not authority.
// CRM independently validates current owning scope and account eligibility.
// Typed forbidden/unavailable/impact-changed outcomes map at the owning HTTP boundary.
// Implementation must support the same SQL UOW or remain unexposed pending a separately approved alternative.
```

## 3\. Transfer semantics

- Only ACTIVE Sales users are eligible in this slice. INVITED/REGISTERED accounts use invitation management; already DEACTIVATED is successful only on an authorized exact durable replay, otherwise409/3023. No hard deletion or reactivation workflow is added.

- Recipient is the target's actual current reporting manager, resolved server-side and revalidated for current ACTIVE/unrestricted Identity, compatible effective Sales/root position/grant and capacity. No request recipient override, self-recipient, inactive manager or automatic ancestor fallback. Refuse409/3024 until an explicit valid reporting relationship exists.

- Transfer ALL personally owned current bank/prospect ownership, including paid Active Clients if still owned, and all incomplete acquisition targets, including overdue/archived/Lost/OnHold. Preserve original dates and historical completed credit. Transfer only target-owned resources; descendants' own portfolios stay with them.

- Reassign every current direct ACTIVE/PENDING report to that same recipient. Deeper descendants keep their immediate parents. Validate resulting hierarchy/pending invitation plan; update source-bound pending placement through the owning workflow so later activation follows the explicit approved reassignment. No expired/revoked historical edge resurrection.

- Set Identity status DEACTIVATED and invalidate sessions/refresh tokens using existing ACCOUNT\_DEACTIVATED reason. Invalidate pending challenges/recovery contexts/invitations and disable active push endpoints through Identity's owning contract. Preserve device/credential/history records; no DEVICE\_REVOKED email or unrelated reason reuse. Retained role records supply no authority while account is ineligible; no automatic restoration is designed.

- Reject self-deactivation and direct root deactivation409/3026. Every eligibility-reducing writer uses the shared protected-administration protocol and current survivor check, even if the target's Sales role is non-protected. No approval bypass, feature flag or HTTP override.

- Fresh MFA,USER.DEACTIVATE,scope,recipient,If-Match and full preview fingerprint are rechecked inside commit locks. Authority is revalidated for the current recipient and every affected cohort. Preview never grants authority.

- Return success only when Identity/User Management/Authorization/CRM action records and durable Audit handoff commit atomically in one supported SQL unit of work. Provider I/O is after commit. No partial deactivation followed by asynchronous best-effort transfers.

- CRM ownership/targets have no approved persistence model yet. Preview, assigned-tenants listing and Deactivate remain unexposed until authoritative adapters/transfer model exist. No mock zeros, stop-gap tables, null workload success or intentionally dead exposed routes.

## 4\. Owner generations and locks

- GET core user detail returns one strong quoted ETag over the complete core management representation and relevant owning versions (Identity contact/lifecycle, business profile, current reporting/parent display, Department and primary/role display). It is an opaque um1.<base64urlSHA256> state validator, not a body-hash/weak tag, authentication token or client rowVersion.

- PATCH and Deactivate require If-Match: missing428/3017; malformed/weak/repeated400/0001; stale412/3022. Compare against authoritative re-read after entry authorization and locks. Stale retries fail before no-op recognition.

- Deactivation preview is a passive GET, with no receipt write/session renewal. Return the target managementVersion,recipient,full counts,blockers and dp1.<base64urlSHA256> previewVersion.

- Hash a canonical versioned impact snapshot:actorId,targetId,target management state,recipient identity/eligibility versions,all direct-report IDs/versions/pending-plan versions,all personally owned bank/target IDs and versions or a provider's proven equivalent owner-generation stamp. Counts alone are insufficient. Never return raw fingerprint inputs/large ID arrays.

- Preview fingerprint is unsigned and stateless; no new signing secret/table/expiry claim. It proves neither issuance nor permission. A client-supplied hash cannot bypass current authorization or exact server recomputation. Any material change requires a new preview409/3025 even when counts remain equal.

- Every CRM assignment/transfer/reporting writer must participate in the same affected-owner/hierarchy lock/fencing protocol. Acquire user gates in sorted order,Department catalogue if needed,hierarchy,protected-administration,Authorization gates,then CRM owner/record gates in stable order. If discovered impact changes the lock set, rollback and bounded restart under the existing protocol.

- Keep the entire action in one SQL UOW; adapters using incompatible stores cannot claim distributed atomicity. Such a provider choice needs a separately approved durable orchestration design before exposure. No app mutex held across remote provider I/O.

Every assign/reassign/complete/archive/owner-affecting mutation updates the proven owner impact generation and takes the established affected-user/hierarchy/CRM locks in canonical order. Transfer both sides under stable ID ordering; source membership cannot change between fingerprint comparison and commit. All target eligibility-changing writers participate. No remote SDK/provider I/O while SQL application locks are held.

## 5\. History and idempotency

CRM records every actual old-owner→new-owner transition with actionId,trusted actor,original target dates and UTC time through its own transaction-aware history model. Existing completed acquisition credit never moves. Shared action/receipt guarantees an exact successful replay creates no duplicate transfer. This contract cannot substitute summary counts for durable item-level transfer history. New Audit vocabulary for concrete CRM transfer entities must be reconciled when the CRM model is designed; until then no route exposes a mock adapter.

## 6\. Assigned-bank disclosure

Scope bank IDs/names independently from user contact visibility. A Head seeing another branch's user does not see their bank list. Direct current owner rows only; no former-owner visibility masquerading as assignment,total/page authorization before disclosure. Return empty only on authoritative success. No financial fields. Reuse owning provider credentials; User Management receives no copy.

## 7\. Release and real-provider gates

- Real permission/actor matrix including Head peer-view but no peer edit,Manager own Executive,Executive self-view,non-Sales denial,multi-role authority and safe target disclosure.

- Immutable/unknown inputs,pair phone normalization,name bounds,target lifecycle,current no-op versus stale If-Match,ambiguous primary assignment and preservation of secondary roles.

- Role/parent simulation,preferred/fallback manager rules,existing-report incompatibility,pending source-plan migration,cycle prevention and no portfolio movement on Edit.

- Preview/commit races:same counts with changed IDs,manager/account deactivation,new assignments,report changes,rule revocation; one compatible winner and complete rollback.

- Session/refresh/challenge invalidation,login blocked after deactivation,protected administrator survivor races,dates/completion credit preserved.

- Concurrent exact replay/body conflict,failed Audit/CRM rollback,one action row/event set per real success. Real SQL lock-order and actual CRM atomicity/provider tests before exposure.

- Swagger DTO/error appCode enums and one JSON per code/status; measure queries and transaction volume. Local validation,CI,migrations and providers are separate gates.

Assigned-tenants,preview andDeactivate are NOT STARTED/unexposed until real entity model,atomic adapters,transfer history,owner fencing and bounded-volume race tests pass. A future external-provider design requires explicit orchestration review; no false single-SQL transaction claim. No new background job or application secret is introduced by publication.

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
| 3.6.3.7. User Management Version and Deactivation Impact Read Model [[3.6.3.7. User Management Version and Deactivation Impact Read Model]] | Logical version/impact model |
| 3.4.12.2. Sales Ownership Transfer Contract for User Deactivation | Future CRM transfer adapter contract |

3.5.3.0 §14 approved lifecycle decisions [[3.5.3.0. Create User and Department Contract Decisions]]; constants/errors/Audit [[3.3.4.1. User Management Code Constants]]; non-secret limits [[3.3.4.2. User Management Non-Secret Configuration]]; owning utilities and exact replay order [[3.4.4.2. User Management Module Utilities and Contracts]]; AuthorizationI2 USER_UPDATE extension [[3.5.2.I2. Validate Role Assignment Contract Specification]]. New routes remain NOT STARTED.

Protected targets retain central policy: a Head/Manager may not administer a target with an effective protected SUPER\_ADMIN grant merely because their primary Sales position is lower. Authorization verifies eligible protected-administrator caller provenance where applicable, plus fresh MFA and the survivor rule, before any eligibility-reducing change. No caller/body/env bypass. Root/self administrative mutation is outside these Sales management actions.

## Explicit deactivation reassignment provenance

Deactivation reassignment is an explicit approved transition to the deactivated person's actual parent, not an invitation picker fallback. Another eligible sibling Manager does not redirect these reports elsewhere. Existing allowed role ancestry,scope,cycle,recipient and protected policies still apply. For a transferred pending invitee, activation validates the current recipient and the trusted deactivation placement provenance; it must not reject the approved direct-to-Head/root placement solely because another intermediate manager exists. Never accept a client claim that an intermediate is unavailable.

Add nullable placement\_action\_id on user\_reporting\_lines,FK to user\_management\_actions.action\_id (NO ACTION). Ordinary rows defaultNULL. A newly transferred direct report keeps its existing invitation source binding when PENDING and records this trusted deactivation action ID. The old edge ends MANAGER\_DEACTIVATED; the new edge is ACTIVE/PENDING as appropriate. The owning policy verifies action\_type=DEACTIVATE\_USER,action.target\_user\_id=old manager,action.recipient\_user\_id=new parent and the actual transition; this reference does not grant permission or waive current recipient eligibility. Later explicit reparent replaces/clears this provenance. Insert the uncommitted action row before linked edges as needed,with all final effects validated before the single transaction commits; failure rolls everything back.

## 18 October 2026 — partial authoritative CRM foundation now published

Sales CRM physical prospect models [[3.6.11. Sales CRM Data Model]] and Approval models [[3.6.12. Approvals Data Model]] now define transactional SQL prospect creation/admission/initial ownership. This settles the earlier store ambiguity for these entities. It does not complete acquisition targets, date periods, payment/completion credit, comprehensive ownership-transfer item history or all affected-owner generation/fencing adapters.

Retain the current release gate: My Team workload routes and user Preview/Deactivate/Assigned Tenants remain unexposed until their complete contracts are implemented and verified. Do not replace the real adapter requirement with fake zeros, nullable workload or a dead route. Initial prospect ownership history is not proof of deactivation-transfer support.

## 1 November 2026 — deactivation transfer built for the My Page release

The Sales CRM side of the deactivation transfer is implemented on local branch feat/my-page (2026-11-01; local validation only, GitHub CI and deployment unverified) as `transferOpenTargets` on the typed port `SALES_TARGET_TRANSFER_PORT` (`src/shared/directory/sales-target-transfer.ts`, implemented by Sales CRM's `SalesTargetTransferService`), called by User Management's deactivation service inside the deactivation SQL unit of work before the obligation check. It is this page's `transferInTransaction` in a narrower form: the recipient is chosen by User Management (the reporting manager; the Head for a Manager; for a Sales Head the Super Admin performing the deactivation), and the result is { transferredTargets, cancelledRequests, transferredProspects }. Per PO rulings C21 to C24 (2026-10-31 and 2026-11-01) every ACCEPTED, unarchived prospect the user owns moves to the recipient at any stage (Live, Lost, Rejected, On Hold, backlog, completed or closed target included); open targets move with their prospect and a pending reassignment request on them is cancelled; COMPLETED and CLOSED targets and all history are never rewritten (completed credit stays with the deactivated user); 409/3029 remains only for a missing recipient and for a pending submission that proposes the user as owner. The earlier statements above that Deactivate stays unexposed pending an adapter, and the preview, assigned-tenants and impact-generation parts of the ports in section 2, are not changed by this release. Full contract: 3.4.12.5 My Page Utilities and Adapters section 3 and 3.5.11.I1.

## Change note 2026-11-01

Added this section for the My Page release; the rest of the page is unchanged.
