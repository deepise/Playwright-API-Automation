---
pageId: "137691434"
title: "3.3.12.6. Active Clients Constants"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-12-06T04:28:33.266Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137691434/3.3.12.6.+Active+Clients+Constants"
parentId: "118095920"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.12. Sales CRM Constants and Configuration"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.12.6. Active Clients Constants

**Built 2026-11-01 (Active Clients slices 1 to 4, branch feat/active-clients, slice 4 commit 75d900b).** Local validation only: not pushed, not deployed, GitHub CI not run. The PO review of 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, review rulings R1 to R5) is built in. Approved by the PO on 2026-11-01 (ADR-0065, ADR-0066). Publication is not CI or deployment evidence. Module order: Tenant 4, Sales CRM 11, Approvals 12. Companion pages: 3.3.12.7 Active Clients Configuration, 3.4.12.6 Active Clients Utilities and Adapters, 3.6.11.8 Active Clients Read Indexes, 3.3.5.1 (tenant constants), 3.3.1.3 (lock order and error catalogue).

> **Info**
>
> **Amendment** 2026-12-06

## 1\. Closed vocabulary (Sales CRM)

| Constant | Value(s) | Description |
| --- | --- | --- |
| SALES\_CLIENT\_STATUS | ACTIVE, INACTIVE | Client status shown by Active Clients (the bank's tenants.organisation\_status). Input alias ARCHIVED is accepted on the status query only (case-insensitive) and always answers INACTIVE. Any other value is 400 / 0001. Default ACTIVE. |
| SALES\_CLIENT\_HR\_ADMIN\_STATE | NOT\_INVITED, INVITED, ACTIVE | Identity's fact about the bank's first user (Bank HR Head); not a client status. NOT\_INVITED also covers invited-but-expired-or-revoked, so the UI offers Send Invite again (D14). INVITED means the latest invitation is PENDING and unexpired; ACTIVE means the first user's status is ACTIVE. |
| SALES\_CLIENT\_ALLOWED\_ACTION | INVITE\_HR\_ADMIN, RESEND\_HR\_ADMIN\_INVITE, EDIT, DEACTIVATE, RESTORE | Values of the allowedActions array on Get Client Details. A convenience only; each route still enforces everything. |
| SALES\_CLIENT\_SORT\_FIELD | ONBOARDED\_AT: 'onboardedAt', BANK\_NAME: 'bankName', TENANT\_CODE: 'tenantCode', BRANCH\_COUNT: 'branchCount' | Allowed sortBy values on List Active Clients. Default onboardedAt (completed\_at of the prospect's COMPLETED target, newest first, tie-break the numeric suffix of tenant\_code ascending). sortDirection is asc or desc, accepted in either case (asc, desc, ASC, DESC; review ruling R5): default desc for onboardedAt and branchCount, asc for bankName and tenantCode. Any other value is 400 / 0001. |
| BANK\_FIRST\_USER\_DESIGNATION | 'HR Admin' | The fixed designation shown for the bank's first user. Not an input; no table stores it. The system role is BANK\_HR\_HEAD (HR Admin is a UI label only). |

## 2\. Permission codes and grants

Resource SALES\_CRM\_CLIENT. Seed rows are defined on 3.7.12.

| Permission | Step-up MFA | Super Admin | Sales Head | Sales Manager | Sales Executive |
| --- | --- | --- | --- | --- | --- |
| SALES\_CRM.CLIENT.READ | no (passive) | yes | yes | yes | yes |
| SALES\_CRM.CLIENT.INVITE\_HR\_ADMIN | yes | yes (any client) | yes (own clients only) | yes (own only) | yes (own only) |
| SALES\_CRM.CLIENT.UPDATE | yes | yes | no | no | no |
| SALES\_CRM.CLIENT.DEACTIVATE | yes | yes | no | no | no |
| SALES\_CRM.CLIENT.RESTORE | yes | yes | no | no | no |

Super Admin-only operations (Edit, Deactivate, Restore) also confirm the actual Super Admin inside the transaction (PLATFORM\_SUPER\_ADMIN\_AUTHORITY), so a grant to another role would not widen them. The owner rule for the invitation (Super Admin for any client; every other role only for a client whose owner\_user\_id equals the caller, exact, not the downline) is Sales CRM's, not Authorization's: the grant is held by four roles, the ownership is a Sales fact. The four read APIs need only SALES\_CRM.CLIENT.READ and have no path-based narrowing: everyone with Sales access sees every active client.

## 3\. Operations and audit events

| Item | Values | Notes |
| --- | --- | --- |
| Idempotency operation names | sales-crm.clients.invite-hr-admin, sales-crm.clients.resend-hr-admin-invite, sales-crm.clients.edit, sales-crm.clients.deactivate, sales-crm.clients.restore | Ledger resource is the tenant id. |
| Sales CRM audit events | CLIENT\_HR\_ADMIN\_INVITED, CLIENT\_HR\_ADMIN\_INVITATION\_RESENT, CLIENT\_UPDATED, CLIENT\_DEACTIVATED, CLIENT\_RESTORED, CLIENT\_WENT\_LIVE (IB-51, 2026-12-06) | Resource type SALES\_CLIENT; resource id is the tenant id. Same transaction as the change. Ids and field names only: no name, email, phone, registration number or contact value in any audit metadata or log line. |
| Sales CRM audit event CLIENT\_WENT\_LIVE (IB-51) | CLIENT\_WENT\_LIVE | Resource type SALES\_CLIENT; resource id is the tenant id. Metadata: tenantId and prospectId only. Actor is the HR Admin whose first successful sign-in moved the prospect SUBSCRIBED to LIVE; result SUCCESS. Written by Sales CRM (TENANT\_FIRST\_SIGN\_IN\_PORT, called by Identity) in the login's own SQL transaction, together with the Subscribed-to-Live STAGE\_CHANGED target event; a failed write rolls the login back (503 / 1010). Written once: any later sign-in, or a bank that is not a SUBSCRIBED prospect, writes nothing. No name, email or other personal value in metadata. Registered in AUDIT\_PRODUCER\_CATALOGUE and the read-side allow-list (audit-metadata-projection.ts). |
| Sales CRM refusal audit event (built) | CLIENT\_COMMAND\_REFUSED | One event type (resource type SALES\_CLIENT, resource id the tenant id) for every refused client command, with result DENIED or FAILED and a closed reason: CLIENT\_NOT\_ACTIVE, CLIENT\_NOT\_INACTIVE, HR\_ADMIN\_ALREADY\_INVITED, HR\_ADMIN\_INVITATION\_NOT\_RESENDABLE, HR\_ADMIN\_EMAIL\_UNAVAILABLE, RESEND\_COOLDOWN, RESEND\_LIMIT, REGISTRATION\_NUMBER\_TAKEN, PATH\_NOT\_ALLOWED (an owner or Super Admin refusal). A missing permission or step-up MFA is audited by Authorization and not repeated here. Built 2026-11-01 (review ruling R4); separate DENIED and FAILED event types were not built. |
| Tenant Management audit events (see 3.3.5.1) | BANK\_ACTIVATED, BANK\_DEACTIVATED, BANK\_RESTORED, BANK\_UPDATED | Resource type TENANT (existing). |
| Identity events reused | USER\_INVITED, USER\_INVITATION\_SENT, USER\_INVITATION\_RESENT | Actor is the Sales user; metadata purpose BANK\_FIRST\_USER and tenantId. |

Every new event type is added to the module constant, AUDIT\_PRODUCER\_CATALOGUE (or the producer drift spec's CATALOGUED / NOT\_YET\_CATALOGUED list) and the read-side metadata allow-list (audit-metadata-projection.ts).

## 4\. Error registry (Sales CRM 4100-4199)

Codes 4125 to 4129 were allocated after 4124 and are BUILT (2026-11-01, Active Clients slice 4, commit 75d900b, local validation only): each is an exception under src/modules/sales-crm/domain/ and a row in docs/blueprint/error-codes.md. Next free Sales CRM code is 4130.

| Code | HTTP | Message | When | Exception |
| --- | --- | --- | --- | --- |
| 4125 | 404 | Client not found | The tenant id is unknown or names a bank that is still a PROSPECT | ClientNotFoundException (Sales CRM) |
| 4126 | 409 | This client is not active | Invite, resend, edit or deactivate on an INACTIVE client | ClientNotActiveException |
| 4127 | 409 | This client is not archived | Restore of a client that is not INACTIVE | ClientNotInactiveException |
| 4128 | 409 | An HR Admin has already been invited for this client | A PENDING (unexpired) invitation or an ACTIVE first user exists | HrAdminAlreadyInvitedException |
| 4129 | 409 | There is no pending HR Admin invitation to resend | None, expired, revoked or accepted | HrAdminInvitationNotResendableException |

Reused, no new number: 2008 (not permitted, including a non-owner invitation), 2009 (step-up), 2020, 0001 (validation, unknown field, bad status or sortBy), 4102 (registration number already exists), 4104 (precondition required), 4105 (stale tp1.), 4012 / 4016 (references, tier scheme), 4107 (Sales CRM unavailable, and the Identity port's UNAVAILABLE), 4108 (rate limited, and the Identity invitation-management limiter), 4109 (idempotency key reused), 4103 (the pipeline refusals for a bank that is no longer PROSPECT), and the Identity codes 1054 (email belongs to a user past INVITED), 1059 (resend cooldown, 429, Retry-After) and 1060 (resend limit, 403). 4002 (TenantSuspendedException, 403) is the answer of the tenant access gate and gains the definition the bank is not ACTIVE; its catalogue row said thrown by the future Tenant Resolver, the gate is its first use (see 3.3.1.3). 4001 is not used by this feature. No Identity, Authorization or Users code is added (next free: Identity 1078, Authorization 2027, Users 3032).

Built 2026-11-01: the reused Identity codes are Identity's own exceptions, exported from Identity's public-api: 1054 is UserCannotBeInvitedException, 1059 is InvitationResendCooldownException (429 with Retry-After) and 1060 is InvitationResendLimitExceededException. A shared BankFirstUserEmailUnavailableException was designed but does not exist and was not needed. A body over 32 KiB on Invite HR Admin and Edit Client is 413 / 0003, refused before parsing and before authentication (review ruling R5).

## 5\. Constants owned by other modules for this feature

| Module | Constant | Value |
| --- | --- | --- |
| Identity | Login failure reason (see 3.6.1.10) | TENANT\_INACTIVE |
| Identity | Invitation purpose marker (metadata only) | BANK\_FIRST\_USER |
| Authorization (src/shared/authorization) | INVITATION\_CONTROLLED\_PURPOSE | { BANK\_FIRST\_USER } |

## 6\. Validation and limits

| Constant | Value | Description |
| --- | --- | --- |
| SALES\_CLIENT\_SEARCH\_MAX\_LENGTH | 100 | Maximum characters of the list search after trimming (minimum 1). Search is literal and case-insensitive over bank name, Bank ID (tenant\_code) and city; % \_ and \[ are escaped. |
| FIRST\_USER\_STATE\_BATCH\_MAX | 1000 | Maximum tenant ids Sales CRM passes to the Identity port per call (summarize); the page's own readStates call is at most 100 ids. |
| List limit | default 25 (SALES\_CRM\_CLIENTS\_PAGE\_DEFAULT\_LIMIT), maximum 100 | The maximum stays SALES\_CRM\_API\_PAGE\_MAX\_LIMIT; see 3.3.12.7. |

## Not constants here

The Authorization seed rows and totals (3.7.12), the lock order (3.3.1.3) and the data columns (3.6.4.1, 3.6.1.2, 3.6.1.10) are defined on their own pages.
