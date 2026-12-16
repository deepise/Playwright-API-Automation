---
pageId: "105906477"
title: "3.5.2.I2. Validate Role Assignment Contract Specification"
spaceKey: "MIDAS"
version: 9
lastModified: "2026-10-29T01:11:52.868Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105906477/3.5.2.I2.+Validate+Role+Assignment+Contract+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.I2. Validate Role Assignment Contract Specification

**Table of Contents**

noteacc99fb07efcpanel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** Adds the trusted operation purpose `REACTIVATION` and `restorePrimaryRoleForReactivation` (see the section "Release 1 amendment: operation purpose REACTIVATION" at the end of this page). `USER_UPDATE` is unchanged. This is an extension of this contract, not a new API. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index). The amendment is BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed.

> **Info**
>
> **Approved contract, including the USER\_UPDATE extension approved on 18 October 2026. Implementation and validation evidence are tracked separately in 3.5.0. Read with** 3.5.2.0 Authorization contract decisions and review findings [[3.5.2.0. Authorization API Contract Decisions and Review Findings]]**.**
>
> ## **DTO and JSON contract reference**
>
> **Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.**
>
> **This is an in-process contract. There is no HTTP request body, public endpoint or HTTP error JSON. The following JSON shows serializable input/result fields for documentation only; trusted principal, validated evidence and unit-of-work handles cannot be supplied by an external client.**
>
> ### **Request DTO / trusted input DTO**
>
> ```typescript
> interface AuthenticatedPrincipal { userId: string; sessionId: string; deviceId: string; authenticationMethod: 'PASSWORD_MFA'; credentialVersion: number; mfaVerifiedAt: string; mustChangePassword: boolean; activeTenantId?: string; activeRegionId?: string; activeBranchId?: string; }
> type AuthorizationDenyReason = 'PERMISSION_MISSING' | 'ROLE_INACTIVE' | 'ASSIGNMENT_PENDING' | 'ASSIGNMENT_REVOKED' | 'ASSIGNMENT_EXPIRED' | 'ASSIGNMENT_NOT_YET_EFFECTIVE' | 'SCOPE_MISSING' | 'SCOPE_MISMATCH' | 'ROLE_ASSIGNMENT_RULE_MISSING' | 'TARGET_ROLE_INACTIVE' | 'TARGET_ROLE_NOT_ASSIGNABLE' | 'PERMISSION_INACTIVE' | 'STEP_UP_MFA_REQUIRED' | 'USER_INELIGIBLE' | 'SECURITY_POLICY_BLOCKED';
>
> type AssignmentScopeInput =
>   | { scopeType: 'PLATFORM' | 'SELF'; tenantId?: never; regionId?: never; branchId?: never }
>   | { scopeType: 'TENANT'; tenantId: string; regionId?: never; branchId?: never }
>   | { scopeType: 'REGION'; tenantId: string; regionId: string; branchId?: never }
>   | { scopeType: 'BRANCH'; tenantId: string; regionId: string; branchId: string };
> interface ScopeDto {
>   scopeId: string; assignmentId: string; scopeType: 'PLATFORM' | 'TENANT' | 'REGION' | 'BRANCH' | 'SELF';
>   tenantId: string | null; regionId: string | null; branchId: string | null;
>   status: 'ACTIVE' | 'REVOKED'; assignedAt: string; revokedAt: string | null;
>   revokeReason: string | null; rowVersion: string;
> }
>
> interface RoleAssignmentValidationRequest {
>   actor: AuthenticatedPrincipal;
>   // operationPurpose is supplied by an authorized internal adapter, not HTTP JSON.
>   operationPurpose: 'INVITATION' | 'ADMIN_ASSIGNMENT' | 'SCOPE_ADDITION' | 'USER_UPDATE' | 'REACTIVATION';
>   targetUserId?: string;
>   assignments: Array<{ roleId: string; scopes: AssignmentScopeInput[];
>     validFrom?: string | null; validUntil?: string | null }>;
> }
> type RoleAssignmentValidationResult =
>   | { decision: 'ALLOW'; evaluatedAt: string; assignments: Array<{
>       roleId: string; scopes: AssignmentScopeInput[];
>       matchedActorAssignmentIds: string[]; matchedRuleIds: string[] }> }
>   | { decision: 'DENY'; reason: AuthorizationDenyReason; evaluatedAt: string }
>   | { decision: 'STEP_UP_MFA_REQUIRED'; reason: 'STEP_UP_MFA_REQUIRED'; evaluatedAt: string }
>   | { decision: 'PENDING_APPROVAL'; reason: 'SECURITY_POLICY_BLOCKED'; evaluatedAt: string };
> // ALLOW is advisory until revalidated in the mutation unit of work.
> // Unavailable dependencies throw AuthorizationUnavailableError.
> ```
>
> ### **Request JSON / serialized input example**
>
> ```json
> {
>   "actor": {
>     "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31410",
>     "sessionId": "7ed1b478-f3d8-466f-9216-3e10eaa31510",
>     "deviceId": "7ed1b478-f3d8-466f-9216-3e10eaa31610",
>     "authenticationMethod": "PASSWORD_MFA",
>     "credentialVersion": 2,
>     "mfaVerifiedAt": "2026-10-10T15:25:00.000Z",
>     "mustChangePassword": false
>   },
>   "operationPurpose": "INVITATION",
>   "assignments": [
>     {
>       "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
>       "scopes": [
>         {
>           "scopeType": "TENANT",
>           "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407"
>         }
>       ]
>     }
>   ]
> }
> ```
>
> ### **Response DTO / typed result**
>
> **The result union above is the response DTO. Execute the protected action only on ALLOW; non-ALLOW outcomes are typed results, not HTTP responses.**
>
> ### **Response JSON / ALLOW result**
>
> ```json
> {
>   "decision": "ALLOW",
>   "evaluatedAt": "2026-10-10T15:30:00.000Z",
>   "assignments": [
>     {
>       "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
>       "scopes": [
>         {
>           "scopeType": "TENANT",
>           "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407"
>         }
>       ],
>       "matchedActorAssignmentIds": [
>         "7ed1b478-f3d8-466f-9216-3e10eaa31404"
>       ],
>       "matchedRuleIds": [
>         "7ed1b478-f3d8-466f-9216-3e10eaa31406"
>       ]
>     }
>   ]
> }
> ```
>
> ### **Error JSON / non-ALLOW result examples**
>
> ```json
> {
>   "decision": "DENY",
>   "reason": "PERMISSION_MISSING",
>   "evaluatedAt": "2026-10-10T15:30:00.000Z"
> }
> ```
>
> ```json
> {
>   "decision": "STEP_UP_MFA_REQUIRED",
>   "reason": "STEP_UP_MFA_REQUIRED",
>   "evaluatedAt": "2026-10-10T15:30:00.000Z"
> }
> ```
>
> ```json
> {
>   "decision": "PENDING_APPROVAL",
>   "reason": "SECURITY_POLICY_BLOCKED",
>   "evaluatedAt": "2026-10-10T15:30:00.000Z"
> }
> ```
>
> **DENY carries a member of the existing AuthorizationDenyReason catalogue, retained internally. Dependency failures reject with the typed AuthorizationUnavailableError defined by the owning module; they are not converted into a fabricated decision. The invoking HTTP adapter owns safe error-envelope mapping.**
>
> ## **1\. API / Contract Name**
>
> **Validate Role Assignment**
>
> ## **2\. Purpose**
>
> **Validate one bounded batch of requested roles/scopes for Identity invitations, administration or scope expansion without persisting authority.**
>
> ## **3\. Interface, exposure and transport**
>
> | Property | Contract |
> | --- | --- |
> | Interface | Application contract |
> | API exposure | INTERNAL |
> | Primary consumer | Backend modules through Authorization port |
> | Transport | In-process only |
> | Method / endpoint | AuthorizationService.validateRoleAssignments() |
>
> ## **4\. Authentication requirement**
>
> **Use the Identity/shared validated AuthenticatedPrincipal and current eligibility through the owning port; internal invocation does not bypass authentication/security policy. A caller token’s roles, tenant or privileges are not authoritative.**
>
> ## **5\. Required permission and applicable scope**
>
> | Gate | Requirement |
> | --- | --- |
> | Permission | USER.INVITE for trusted invitation adapter; AUTHORIZATION.ASSIGNMENT.CREATE for assignment creation; AUTHORIZATION.SCOPE.UPDATE for scope addition; USER.UPDATE for trusted USER\_UPDATE; USER.DEACTIVATE for trusted REACTIVATION (Release 1 amendment). |
> | Scope | Every requested role/scope must have a current eligible assigner witness and matching delegation rule. |
>
> **Every required permission must itself have eligible scope coverage. Composite permissions are AND, not OR. Normal application logic never authorizes from a role name.**
>
> ## **6\. Delegation and protected-role policy**
>
> **Require an ACTIVE assigner-role→target-role rule and an eligible actor-role assignment witness for every requested scope. Preserve provenance; ANY\_SCOPE does not waive operation permission, hierarchy or protected policy.**
>
> ## **7\. Step-up MFA and approval**
>
> **Evaluate permission/scope/policy first, then require current Identity assurance when permissions.requires\_step\_up\_mfa is true. isSensitive alone does not imply MFA. Identity owns proof and freshness; no OTP/proof flag is accepted in this DTO. Approval cannot be fabricated by this service: a required but incomplete prerequisite blocks execution with non-ALLOW/2010. No business mutation or 202 acceptance is invented without an actual approved workflow.**
>
> ## **8\. Request body / input contract**
>
> | Field | Required | Validation / meaning |
> | --- | --- | --- |
> | assignments | required | 1–20 requests; each has 1–20 distinct valid scopes; reject duplicate normalized role/scope/time requests. |
> | operationPurpose | trusted adapter only | Fixed operation→permission mapping. No arbitrary permission override, sourceType or service privilege bypass. |
> | targetUserId | context-dependent | Required for existing-user assignment/scope workflows; invitation may validate prospective target before Identity creation. |
>
> ```typescript
> type AssignmentScopeInput =
>   | { scopeType: 'PLATFORM' | 'SELF'; tenantId?: never; regionId?: never; branchId?: never }
>   | { scopeType: 'TENANT'; tenantId: string; regionId?: never; branchId?: never }
>   | { scopeType: 'REGION'; tenantId: string; regionId: string; branchId?: never }
>   | { scopeType: 'BRANCH'; tenantId: string; regionId: string; branchId: string };
> interface ScopeDto {
>   scopeId: string; assignmentId: string; scopeType: 'PLATFORM' | 'TENANT' | 'REGION' | 'BRANCH' | 'SELF';
>   tenantId: string | null; regionId: string | null; branchId: string | null;
>   status: 'ACTIVE' | 'REVOKED'; assignedAt: string; revokedAt: string | null;
>   revokeReason: string | null; rowVersion: string;
> }
> ```
>
> ## **9\. Structural validation**
>
> **UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.**
>
> ## **10\. Business validation and lifecycle rules**
>
> -   **Read-only validation: no user, invitation, assignment, scope, challenge or approval is created. The caller owns its workflow and creation transaction.**
>
> -   **Evaluate each requested role as ACTIVE and each scope with authoritative Tenant Management hierarchy. Require current actor permission plus matching active assigner role/rule; every requested scope must pass.**
>
> -   **Permission coverage and rule provenance must both cover the requested scope; using two unrelated roles cannot widen either scope. ANY\_SCOPE only relaxes the rule’s relationship condition, not operation permission or protected-role policy.**
>
> -   **WITHIN\_ASSIGNED\_SCOPE includes equal/descendant scope; SAME\_SCOPE is exact canonical shape; CHILD\_SCOPE is strict descendant; SAME\_TENANT requires a concrete matching tenant on both sides and excludes PLATFORM/SELF. ANY\_SCOPE never waives hierarchy eligibility.**
>
> -   **Unknown role, protected-role refusal and foreign scope map to safe failure at the invoking HTTP API; do not disclose a role’s existence before request authority.**
>
> -   **An invitation target may be INVITED/REGISTERED and therefore planned assignment PENDING; this validator never changes Identity status. Reject suspended/deactivated targets for new grants by current policy. The only exception is the trusted REACTIVATION purpose, which requires a target that is exactly DEACTIVATED (Release 1 amendment below).**
>
> -   **Temporary windows and duplicate conflicts are checked, but an ALLOW result must be revalidated under mutation locks/versions. It is not a reusable signed authorization token.**
>
> -   **Failure of any batch item returns one non-ALLOW result; no partial grant. Internal reason remains protected diagnostic data. No permission to assign every role is inferred from USER.INVITE.**
>
>
> ## **11\. Processing flow**
>
> 1.  **Validate bounded DTO and trusted operation purpose.**
>
> 2.  **Resolve required actor permission and eligible actor assignments.**
>
> 3.  **For each role/scope resolve hierarchy, active rule and protected/delegation constraints; validate dates and duplicate conflicts.**
>
> 4.  **Only after substantive authority succeeds evaluate Identity assurance / registered Approval prerequisites.**
>
> 5.  **Return normalized ALLOW plan or non-ALLOW result, preserving matched provenance for transaction revalidation.**
>
>
> ## **12\. Entities and owning-module boundaries**
>
> | Entity / port | Use |
> | --- | --- |
> | roles | Authorization-owned SQL state; only Authorization repositories may access it. |
> | permissions | Authorization-owned SQL state; only Authorization repositories may access it. |
> | role\_permissions | Authorization-owned SQL state; only Authorization repositories may access it. |
> | user\_role\_assignments | Authorization-owned SQL state; only Authorization repositories may access it. |
> | user\_role\_assignment\_scopes | Authorization-owned SQL state; only Authorization repositories may access it. |
> | role\_assignment\_rules | Authorization-owned SQL state; only Authorization repositories may access it. |
> | Identity port | Validated principal, authoritative target-user metadata/eligibility and required MFA assurance; no foreign repository imports. |
> | Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
> | Audit port | Canonical durable event acceptance for actual security transitions. |
>
> ## **13\. Configuration and utilities**
>
> **Existing 3.3.3.2 feature/enforcement, cache, audit and capability policy as applicable. API bounds and throttles proposed in shared decisions apply to this endpoint. Authorization has no module-specific secrets; MFA freshness belongs to Identity.**
>
> **Use AuthorizationService, RoleAssignmentValidator, RoleAssignmentPolicyEvaluator, ScopeRelationshipEvaluator, ProtectedRolePolicyEvaluator. These are documented capabilities, not claims that classes already exist. Reuse shared validation, request-context, error-envelope, clock and SQL unit-of-work infrastructure.**
>
> ## **14\. Transaction boundary**
>
> **Read-only evaluation; no business lifecycle persistence. A validation/ALLOW result must be re-evaluated or bound to current locked/versioned state when the caller performs its mutation. Typed dependency failures must stop caller execution.**
>
> ## **15\. Concurrency and preconditions**
>
> **Evaluation reads current state/time and preserves witness provenance. A decision is not a reusable permission token; caller mutation must coordinate with policy changes.**
>
> ## **16\. Idempotency and retry**
>
> **This contract is read-only; retries re-evaluate present authority and may return a different decision after policy or time changes.**
>
> ## **17\. Success status and response contract**
>
> **Return the typed normalized result; no HTTP status or platform envelope in-process.**
>
> ```typescript
> interface RoleAssignmentValidationRequest {
>   actor: AuthenticatedPrincipal;
>   // operationPurpose is supplied by an authorized internal adapter, not HTTP JSON.
>   operationPurpose: 'INVITATION' | 'ADMIN_ASSIGNMENT' | 'SCOPE_ADDITION' | 'USER_UPDATE' | 'REACTIVATION';
>   targetUserId?: string;
>   assignments: Array<{ roleId: string; scopes: AssignmentScopeInput[];
>     validFrom?: string | null; validUntil?: string | null }>;
> }
> type RoleAssignmentValidationResult =
>   | { decision: 'ALLOW'; evaluatedAt: string; assignments: Array<{
>       roleId: string; scopes: AssignmentScopeInput[];
>       matchedActorAssignmentIds: string[]; matchedRuleIds: string[] }> }
>   | { decision: 'DENY'; reason: AuthorizationDenyReason; evaluatedAt: string }
>   | { decision: 'STEP_UP_MFA_REQUIRED'; reason: 'STEP_UP_MFA_REQUIRED'; evaluatedAt: string }
>   | { decision: 'PENDING_APPROVAL'; reason: 'SECURITY_POLICY_BLOCKED'; evaluatedAt: string };
> // ALLOW is advisory until revalidated in the mutation unit of work.
> // Unavailable dependencies throw AuthorizationUnavailableError.
> ```
>
> ## **18\. Example response / result**
>
> ```json
> {
>   "decision": "ALLOW",
>   "evaluatedAt": "2026-10-10T15:30:00.000Z",
>   "assignments": [
>     {
>       "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
>       "scopes": [
>         {
>           "scopeType": "TENANT",
>           "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407"
>         }
>       ],
>       "matchedActorAssignmentIds": [
>         "7ed1b478-f3d8-466f-9216-3e10eaa31404"
>       ],
>       "matchedRuleIds": [
>         "7ed1b478-f3d8-466f-9216-3e10eaa31406"
>       ]
>     }
>   ]
> }
> ```
>
> ## **19\. Errors / non-ALLOW results**
>
> **Internal DENY/STEP\_UP\_MFA\_REQUIRED/PENDING\_APPROVAL are non-executing typed results. Dependency unavailability throws a typed error and must never become an ALLOW or fake business denial.**
>
> ```typescript
> if (result.decision !== 'ALLOW') {
>   // stop the protected action; caller maps safe failure or invokes owned workflow
> }
> // Typed AuthorizationUnavailableError maps to 503 in the owning HTTP adapter.
> ```
>
> ## **20\. Resource disclosure and security**
>
> **Resolve operation authority before exposing target existence. For assignments/scopes/rules, absent and foreign references use the same endpoint-specific safe missing response; unknown role follows 2002. No unauthorized totals, IDs, hidden scope metadata or detailed delegation reasons. Parameterize SQL and allowlist sorts. Return no credentials, hashes, tokens, raw browser device identifiers, user-agent, exact location, secret/env values or unrestricted user records.**
>
> ## **21\. Audit events and context**
>
> This I2 validation contract and the shared validator are pure: they publish no Audit event. The explicit owning orchestration records actual refusals after rollback under the final refusal amendment. I3 remains non-publishing. Successful role-command writes and committed transition events remain owned by their mutation workflow; they are not side effects of this validator.
>
> ## **22\. Permission-version and current-state impact**
>
> **Authorization evaluation is read-only and never increments a version.**
>
> **Next evaluation must see committed revocation/lifecycle changes. v1 baseline reads current SQL security state; cache can optimize only with coherent freshness verification of all grant dependencies. Durable post-commit invalidation is retained for recovery, but TTL or message delivery cannot authorize stale positive grants. Fail unavailable with 503 when safe state cannot be resolved.**
>
> ## **23\. Rate limits and operational behavior**
>
> **Internal calls apply bounded input and owning-use-case abuse controls; internal transport is not exemption from administrative policy.**
>
> ## **24\. Notifications, token and cookie behavior**
>
> **This operation creates no login session, access/refresh token or cookie changes. No new notification template/provider is introduced. Audit is the mandatory record for administrative security changes; any later notification requirement must use Notifications’ registered type/template and durable post-commit workflow. Authorization does not change password/MFA/Identity lifecycle.**
>
> ## **25\. Example request / invocation**
>
> ```typescript
> AuthorizationService.validateRoleAssignments()
> {
>   "actor": "<validated principal>",
>   "operationPurpose": "INVITATION",
>   "assignments": [
>     {
>       "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
>       "scopes": [
>         {
>           "scopeType": "TENANT",
>           "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407"
>         }
>       ]
>     }
>   ]
> }
> ```
>
> ## **26\. Verification and acceptance criteria**
>
> -   **HR of BANK\_A cannot validate BANK\_B roles/scopes or SUPER\_ADMIN.**
>
> -   **Mixed valid/invalid batch yields no partial approval or mutation.**
>
> -   **Rule revoked between validation and creation is rejected by creation’s transaction revalidation.**
>
> -   **Validate structural errors, missing permission, stale/revoked principal, resource disclosure and dependency outage behavior.**
>
>
> **These are required implementation tests, not tests executed by publishing this documentation.**
>
> ## **27\. Developer guidelines and dependencies**
>
> **Keep controllers thin and domain orchestration in Authorization. Other modules use ports/application contracts, never Authorization tables or loopback HTTP. Use server-owned UTC clock, deterministic scope shape, current-state eligibility, database concurrency guards and canonical durable Audit. Complete the shared review items, error-catalogue reconciliation, configuration validation, SQL constraints and owning-module ports before exposing this API.**
>
> ## **28\. Source documents and contract summary**
>
> -   3.5.2. RBAC & Authorization API Index [[3.5.2. RBAC & Authorization API Index]]
>
> -   3.3.3.1. Code Constants [[3.3.3.1. Code Constants]]
>
> -   3.3.3.2. Non-Secret Config [[3.3.3.2. Non-Secret Config]]
>
> -   3.3.3.3. Secret Config [[3.3.3.3. Secret Config]]
>
> -   3.4.3.1. Authorization Module Utilities [[3.4.3.1. Authorization Module Utilities]]
>
> -   3.7.2. Permission Data Seeder [[3.7.2. Permission Data Seeder]]
>
> -   3.6.2.1. Roles [[3.6.2.1. Roles]]
>
> -   3.6.2.2. Permissions [[3.6.2.2. Permissions]]
>
> -   3.6.2.3. Role Permissions [[3.6.2.3. Role Permissions]]
>
> -   3.6.2.4. User Role Assignments [[3.6.2.4. User Role Assignments]]
>
> -   3.6.2.5. User Role Assignment Scopes [[3.6.2.5. User Role Assignment Scopes]]
>
> -   3.6.2.6. Role Assignment Rules [[3.6.2.6. Role Assignment Rules]]
>
>
> **Validate Role Assignment: AuthorizationService.validateRoleAssignments(). Authenticate through Identity; enforce current permission + scoped assignment + policy. Publish for review, implement and validate separately.**
>
> ## **Scope policy reconciliation**
>
> **EXTERNAL target roles require tenant-bearing TENANT/REGION/BRANCH scope and reject PLATFORM/SELF. SUPER\_ADMIN requires explicit PLATFORM and no assignment end date. Tenant hierarchy eligibility is resolved through its owning port; when required proof is unavailable, return a typed unavailable outcome for the caller to map to its documented boundary error (Authorization HTTP 503/2020). Never treat missing Tenant Management as policy approval. See** approved release reconciliation [[3.5.2.0. Authorization API Contract Decisions and Review Findings]]**.**
>
> ## **Trusted User Management primary-role update purpose**
>
> **Approved extension pending implementation; existing BUILT baseline does not verify this addition.**
>
> **A primary Sales-role edit uses a new trusted internal operationPurpose USER\_UPDATE, fixed to USER.UPDATE, with targetUserId required and one supported Sales-role/PLATFORM plan. It reuses current delegation/protected policy,simulates final hierarchy and revalidates in the caller SQL UOW. Authorization replaces only the unambiguous old primary assignment; preserves unrelated grants and old validity-window bounds; never converts a temporary grant to permanent. USER\_UPDATE is not an assignment source type: use existing ADMIN\_ASSIGNMENT provenance with the owning approved action reference. No free permission string,public purpose override or broad ASSIGNMENT.CREATE/REVOKE grants are added to Sales roles.**
>
> **Protected targets retain central policy: a Head/Manager may not administer a target with an effective protected SUPER\_ADMIN grant merely because their primary Sales position is lower. Authorization verifies eligible protected-administrator caller provenance where applicable, plus fresh MFA and the survivor rule, before any eligibility-reducing change. No caller/body/env bypass. Root/self administrative mutation is outside these Sales management actions.**
>
> **USER\_UPDATE requires ACTIVE target,one replacement Sales-role assignment with explicit PLATFORM scope and preserved old validity bounds. The adapter itself authorizes USER.UPDATE,delegation,actor/target management subtree and simulated final hierarchy; target role/rule/scope state is re-read under the same mutation UOW. Reject ambiguous primary assignment409/3023 at the owning User Management boundary. Apply/revoke is done by Authorization's owning mutation port,not this read validator. Existing INVITATION/ADMIN\_ASSIGNMENT/SCOPE\_ADDITION behaviour remains unchanged; no new public purpose parameter or source enum.**
>
> ## **18 October 2026 — USER\_UPDATE owning adapter**
>
> **USER\_UPDATE maps only to USER.UPDATE and requires ACTIVE target, one primary Sales role at explicit PLATFORM scope, current delegation, fresh MFA and protected-role checks. User Management owns hierarchy simulation; Authorization owns primary-assignment replacement through USER\_UPDATE\_ROLE\_PORT. Apply only within the same locked UOW after validation, preserve validity bounds/unrelated grants, and record ADMIN\_ASSIGNMENT with source\_id = management action ID. This purpose is trusted internal input, never an HTTP body override. Existing source enums are unchanged.**
>
> **Reported implemented on local feat/user-lifecycle, not pushed, no PR, local validation only. This is an extension of the existing I2 API, not an additional counted API.**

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

### E. Role-replacement atomicity — correctness gate

Code reading (not yet test-proved): UserUpdateRoleAssignmentService.replace revokes the old assignment and creates the new one in the same unit of work (user-update-role-assignment.service.ts:325-361); a REFUSED creation returns an outcome, User Management throws (user-update.service.ts:559-572), and the transaction callback rejects, so the revocation should roll back (user-update.service.ts:223-240). This is to be PROVED by test T13 before any audit follow-up is deferred. If the old assignment can remain durably revoked after a failed replacement, that is a correctness defect, to be fixed as a defect and not deferred as an Audit follow-up.

T13 is NOT RUN by publication. Do not mark atomicity proved, defer a correctness defect, or close the audit follow-up based on code reading alone. Before wiring A5, inspect which precise safe reason survives the actual Update User typed outcome; preserve it where available. Use NOT\_PERMITTED only where that detail is truly lost. If an available safe reason is missing from the closed registration, reconcile it explicitly rather than replacing it with a false PERMISSION\_MISSING or NOT\_PERMITTED.

The Edit Options exception excludes refusal Audit events from that endpoint; it does not suppress independent Identity session-network observations or other already-approved infrastructure events. Pure I2/I3/validator calls publish no events themselves. Count refusal ownership using matching event types and correlation, not by assuming an HTTP request produces no Audit activity.

Canonical ownership/reason mapping: 3.3.4.1 §5 final refusal Audit amendment v2 [[3.3.4.1. User Management Code Constants]]. Exact projection registrations: 3.5.10.2 final refusal Audit amendment v2 [[3.5.10.2. Get Audit Event]].

## Update User refusal recording versus Audit-volume switches —

**Approved clarification; implementation and T17/T18 validation pending.** No new environment variable, HTTP API, public appCode or count change. Defaults remain true. No deployed setting is changed or verified by publication.

`recordUpdateRefusal` is an explicitly non-pure, Authorization-owned recording operation, separate from I2/I3 validation. Update User invokes it outside the refused business transaction, after rollback if a transaction was started. For every genuine permission denial or step-up requirement it attempts `ACCESS_DENIED` or `STEP_UP_MFA_REQUIRED`, result DENIED, regardless of `AUTHORIZATION_AUDIT_ACCESS_DENIED_ENABLED` and `AUTHORIZATION_AUDIT_STEP_UP_MFA_REQUIRED_ENABLED`. User Management does not duplicate these events.

The recording method is not part of this pure validation contract and does not make I2/I3 or the shared validator publish. Existing role-command mutations and their committed transition events remain separate.

The exception bypasses only those two Authorization audit-volume switches. It does not bypass `AUDIT_MODULE_ENABLED`, shared publication validation, actor/resource rules, payload protection or durable-acceptance handling. With `AUDIT_MODULE_ENABLED=false`, the shared publisher accepts nothing and the recording call reports false. Audit being disabled or a publication failure preserves the original refusal, is logged with event type and safe reason only, and is never counted as an accepted Audit event. No fire-and-forget or reuse of a rolled-back business transaction.

Canonical publisher behaviour: 3.4.3.1 §22 AuthorizationAuditPublisher [[3.4.3.1. Authorization Module Utilities]]. Configuration: 3.3.3.2 Authorization Non-Secret Config [[3.3.3.2. Non-Secret Config]]. T17/T18: 6.1.6.3.17 Update User Detailed Test Cases [[6.1.6.3.17. Update User Detailed Test Cases]].

## Release 1 amendment: operation purpose REACTIVATION —

note89b1c8339d13panel\_c1

**Release 1 amendment, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md).** Implementation status: see 3.5.0 API Implementation Status Index. BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed. This is an extension of this contract, not a new or separately counted API.

**Release 1 amendment, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md).** Implementation status: see 3.5.0 API Implementation Status Index. BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed. This is an extension of this contract, not a new or separately counted API.

### USER\_UPDATE restriction (unchanged)

`USER_UPDATE` still requires an `ACTIVE` target (`TARGET_NOT_ACTIVE`). Reactivation does not use it.

### Operation purpose REACTIVATION

**Port.** Extend `src/shared/authorization/user-update-role-port.ts`, or add a sibling method on the same contract:

```typescript
restorePrimaryRoleForReactivation({ actor, targetUserId, newRoleId, expectedAssignment?, actionId }, uow)
```

It is called by Reactivate User (3.5.3.23) in mode ACTIVE\_RESTORE, inside the reactivation unit of work, while the target is still `DEACTIVATED`.

**Requires:**

- target status exactly `DEACTIVATED`;

- `USER.DEACTIVATE` at `PLATFORM` with fresh MFA;

- delegation over the new role and, when it is replaced, the old role;

- `newRoleId` a Sales role UUID.

**Effect:**

- the same role keeps its assignment;

- a different role revokes the old assignment with `ROLE_CHANGED` and creates an `ACTIVE` `ADMIN_ASSIGNMENT` sourced by the action.

**Refusals:**

| Refusal | Maps to |
| --- | --- |
| `ACCESS_DENIED` | 403/2008 |
| `STEP_UP_MFA_REQUIRED` | 403/2009 |
| `TARGET_NOT_DEACTIVATED` | 409/3030 |
| `ROLE_NOT_DELEGABLE` | 409/3031 |
| `AMBIGUOUS_PRIMARY` | 409/3023 |
| `ASSIGNMENT_CHANGED` | 412/3022 |
| `UNAVAILABLE` | 503/2020 |

**Refusal audit.** `recordReactivationRefusal(record)` publishes Authorization's own refusal after rollback, for `ACCESS_DENIED` and `STEP_UP_MFA_REQUIRED` only. Like `recordUpdateRefusal`, it is a non-pure recording operation separate from this validation contract; one refusal produces exactly one owning event, and User Management owns the other business refusals.
