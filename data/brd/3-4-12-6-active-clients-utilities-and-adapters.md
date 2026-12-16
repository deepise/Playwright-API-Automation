---
pageId: "138346625"
title: "3.4.12.6. Active Clients Utilities and Adapters"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-01T19:11:04.151Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138346625/3.4.12.6.+Active+Clients+Utilities+and+Adapters"
parentId: "6815747"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.12. Sales / CRM Service"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.12.6. Active Clients Utilities and Adapters

**Built locally on feat/active-clients (commits a8a463b, d54af62, 0040c56 and 75d900b); not pushed, not deployed, GitHub CI not run.** Approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, Utilities section, A10 to A19; ADR-0065, ADR-0066). Every file and name below was checked against the code on the branch; local validation only. Publication is not CI or deployment evidence.

## 1\. Domain helpers (Sales CRM)

| File | Name | Behaviour |
| --- | --- | --- |
| src/modules/sales-crm/domain/client-contact-disclosure.ts | contactDisclosureOf({ actorPath, actorUserId, ownerUserId }) | Returns FULL for the Super Admin and Sales Head paths; FULL for any other caller whose user id equals the client's owner (the prospect's owner\_user\_id); MASKED otherwise. Called once per response, so the details response carries one boolean contactsMasked (true when the caller got masked values). Types: CONTACT\_DISCLOSURE, ContactDisclosure. |
| src/modules/sales-crm/domain/client-contact-disclosure.ts | discloseContact(contact, mode) | FULL returns the contact as stored. MASKED applies the shared maskEmail and maskPhone to email and phone and maskPhone to officePhone (empty or absent values stay as they are); name and designation are kept. One place, so the list of masked fields cannot drift. The office phone is masked as a phone (D6). |
| src/modules/sales-crm/domain/client-contact-disclosure.ts | discloseClientContact(contact, mode) | discloseContact for a stored client contact whose phone is held as countryCode and mobileNumber: in FULL both parts are returned beside the joined phone; MASKED returns them as null (the joined phone is masked as above). Used by Get Client Details for the primary contact, the secondary contact and the Bank HR Head. |
| src/modules/sales-crm/domain/client-allowed-actions.ts | allowedActionsOf(facts) | Pure derivation of allowedActions from ClientActionFacts: INVITE\_HR\_ADMIN when the caller holds the invite permission at platform scope, is the Super Admin or the exact owner, the client is ACTIVE and hrAdmin.state is NOT\_INVITED; RESEND\_HR\_ADMIN\_INVITE on the same authority when hrAdmin.state is INVITED; EDIT and DEACTIVATE for a Super Admin on an ACTIVE client; RESTORE for a Super Admin on an INACTIVE client. hrAdmin.state comes from Identity as given (see the Identity table below); Sales CRM does not derive it. |
| src/modules/sales-crm/domain/client-edit.ts | canonicalizeClientEdit(body) | Turns a syntax-valid Edit Client body into the canonical submission by reusing canonicalizeSubmission (so the wire shape cannot drift from Create and Edit Prospect); sales is optional and left absent when not sent. Returns the submission or the safe problems (a phone the normalizer refuses, a secondary email equal to the primary one). |
| src/modules/sales-crm/domain/client-edit.ts | contactChanged, changedSalesFacts(stored, submission) | contactChanged tells whether a submitted contact differs from the stored one; changedSalesFacts names, as field names only, the Sales CRM facts an edit changes (contacts, lead source and rating, a note) against StoredClientFacts. |
| src/modules/sales-crm/domain/active-client.repository.ts | ActiveClientRepository, ACTIVE\_CLIENT\_REPOSITORY | The domain-layer repository interface and its injection token for the client list, totals, identity and reference reads (row and selection types ActiveClientRow, ActiveClientSelection, ClientIdentity, ClientReferences). Implemented in infrastructure by ActiveClientReadRepository. |

### Application, API and infrastructure helpers (Sales CRM)

| File | Name | Behaviour |
| --- | --- | --- |
| src/modules/sales-crm/infrastructure/active-client-read.repository.ts | ActiveClientReadRepository (list, totals, activeTenantIds, clientOwnerIds, clientStates, findIdentity, findReferences, onboardedAt) | The SQL reads behind the client list, KPIs, filter options and details. totals returns the ACTIVE client count and the SUM of tenant\_bank\_projection.branch\_count in one statement; activeTenantIds returns the ACTIVE tenant ids for the Identity batches. Implements ActiveClientRepository. |
| src/modules/sales-crm/application/active-client-query.service.ts | ActiveClientQueryService (summary, list, details, filterOptions) | The four read use cases. summary combines totals and activeTenantIds with BANK\_FIRST\_USER\_PORT.summarize (batches of at most FIRST\_USER\_STATE\_BATCH\_MAX = 1000) into totalClients, branches, hrAdminInvited and hrAdminActive. |
| src/modules/sales-crm/application/client-command-support.service.ts | ClientCommandSupport (identityOf, requireSuperAdmin, requireOwnerOrSuperAdmin, confirmSuperAdmin, lockClient, lockProspect) | The checks and locks the five Active Clients commands share: finds the client (unknown or PROSPECT bank is 4125), applies the Super Admin and owner-or-Super-Admin rules, re-confirms the path inside the transaction and takes the bank lifecycle lock and the prospect lock in canonical order. |
| src/modules/sales-crm/application/client-outcome-errors.ts | raiseUnavailable, raiseClientNotActive, raiseRefusal, HR\_ADMIN\_PHONE\_INVALID\_MESSAGE | Maps the typed outcomes of Identity's and Tenant Management's ports to Active Clients' errors in one place (4125, 4126, 4128, 4129, 1054, 1059, 1060, 4108, 2009, 2008, 0001, 2020 and 4107), carrying no name, email or phone into a message. |
| src/modules/sales-crm/application/client-edit.service.ts | ClientEditService | Edit Client Details (PATCH /sales/clients/{tenantId}); see section 5. |
| src/modules/sales-crm/application/client-hr-admin.service.ts, client-lifecycle.service.ts | ClientHrAdminService, ClientLifecycleService | The invite and resend Bank HR Head use cases (through BANK\_FIRST\_USER\_PORT) and the deactivate and restore use cases (through TENANT\_LIFECYCLE\_PORT). |
| src/modules/sales-crm/api/client-command-entry.guard.ts | ClientCommandEntry(rule), ClientCommandEntryGuard | Decides a command's mutation quota and entry authority (permission at PLATFORM, fresh MFA, Sales or root path) before the body is read, so these refusals come before body and precondition-header validation; Edit Client also asks for its state checks here. A refusal raised here is offered to the Sales CRM refusal audit. |
| src/modules/sales-crm/api/client-route-errors.ts | CLIENT\_LIMIT\_ERRORS, CLIENT\_READ\_NOT\_PERMITTED, CLIENT\_STEP\_UP, CLIENT\_REPLAY\_ERRORS | The documented errors the Active Clients routes share, each built from a real exception instance so the generated documentation cannot drift from the runtime message. |

### Identity and Tenant Management helpers

| File | Name | Behaviour |
| --- | --- | --- |
| src/modules/identity/domain/bank-first-user-state.ts | hrAdminStateOf(userStatus, latest, now), isLivePending, reportedInvitationStatus, invitationFactOf, invitationsSentOf, groupByTargetTenant | The one derivation of the Bank HR Head state: ACTIVE when the first user's account is ACTIVE, INVITED when the latest invitation is PENDING and unexpired, otherwise NOT\_INVITED. Reached by Sales CRM only through BANK\_FIRST\_USER\_PORT, so list, details and KPIs cannot disagree. |
| src/modules/identity/application/bank-first-user.service.ts (with bank-first-user-invitation.service.ts and bank-first-user-read.service.ts) | BankFirstUserService | Implements BANK\_FIRST\_USER\_PORT (provided by Identity's module); the invitation and read services hold the invite, resend, states, detail and summarize logic. |
| src/modules/tenants/domain/client-revision.ts | planClientRevision(current, input) | Pure plan of an Edit Client revision of an ACTIVE bank: the row to write, the changed field names, the old and new bank type id and registration number, and whether the tier moved (the tier rule runs only when the branch count changed). Called by TenantLifecycleService.reviseClient. |
| src/modules/tenants/application/tenant-lifecycle.service.ts | TenantLifecycleService (lock, activate, deactivate, restore, reviseClient) | Implements TENANT\_LIFECYCLE\_PORT. |

## 2\. Masking (shared utility, reused unchanged)

src/shared/utils/masking.ts (Confluence 3.4.1 section 32) is reused unchanged: maskEmail keeps the first character of the local part and the whole domain (rajesh@bank.com becomes r\*\*\*\*\*@bank.com; a one-character local part is fully hidden); maskPhone keeps a leading + and the last four digits (+919876543210 becomes +\*\*\*\*\*\*\*\*\*3210; four digits or fewer become \*\*\*). No new format is introduced. Masked values never appear in logs or audit (they carry no contact value at all).

Open item, not decided: Get Prospect Details (3.5.11.4) and Get Target Details (3.5.11.17) return contacts unmasked to every Sales path, so a Manager could read a client's contacts through them. The PO parked this until frontend integration (A26); recommendation: apply the same helper there when the prospect's bank is ACTIVE or INACTIVE.

## 3\. KPI builder

ActiveClientReadRepository.totals runs one SQL statement for the ACTIVE client count and the SUM of tenant\_bank\_projection.branch\_count, and activeTenantIds returns the ACTIVE tenant ids. ActiveClientQueryService.summary combines them with the Identity port's summarize result (BANK\_FIRST\_USER\_PORT, batches of at most FIRST\_USER\_STATE\_BATCH\_MAX = 1000) into totalClients, branches, hrAdminInvited and hrAdminActive. KPIs are global (untouched by list search or filters), identical for the four roles and cover ACTIVE clients only. hrAdminInvited counts banks whose Bank HR Head has a PENDING, unexpired invitation only; hrAdminActive counts banks whose Bank HR Head user is ACTIVE; a bank is in at most one of the two. Identity never reads tenants; Sales CRM never reads Identity's tables.

## 4\. Shared contract files (types and tokens only)

| File | Token | Spec |
| --- | --- | --- |
| src/shared/tenancy/tenant-lifecycle-port.ts | TENANT\_LIFECYCLE\_PORT | 3.5.4.I1 |
| src/shared/tenancy/tenant-operational-status-port.ts | TENANT\_OPERATIONAL\_STATUS\_PORT | 3.5.4.I2 |
| src/shared/identity/bank-first-user-port.ts | BANK\_FIRST\_USER\_PORT | 3.5.1.I4 |
| src/shared/authorization/external-tenant-access-port.ts | EXTERNAL\_TENANT\_ACCESS\_PORT | 3.5.2.I4 |
| src/shared/authorization/invitation-assignment-port.ts (extended) | INVITATION\_ASSIGNMENT\_PORT | 3.5.2.15 and 3.5.2.17 section 13: controlled option on validate and plan, targetTenantId on activate |

The contract pages themselves are published separately (3.5.4.I1, 3.5.4.I2, 3.5.1.I4, 3.5.2.I4); this page lists only the files. Sales CRM only consumes ports in this feature and provides none (no 3.5.11.Iy is added).

## 5\. Reused building blocks (Edit Client)

ClientEditService (src/modules/sales-crm/application/client-edit.service.ts; PATCH /sales/clients/{tenantId}) reuses Edit Prospect's resolveSubmissionMetadata (application/prospect-command-dependencies.service.ts, reference validation), applySecondaryContact (application/apply-secondary-contact.ts) and prospectVersion (domain/prospect-version.ts), and canonicalizes the body with canonicalizeClientEdit (domain/client-edit.ts), so validation and the wire shape cannot drift. The bank part is written only through TENANT\_LIFECYCLE\_PORT.reviseClient (ACTIVE rows only), planned by planClientRevision in Tenant Management.
