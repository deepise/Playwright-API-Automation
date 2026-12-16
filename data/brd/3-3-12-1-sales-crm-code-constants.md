---
pageId: "118161475"
title: "3.3.12.1. Sales CRM Code Constants"
spaceKey: "MIDAS"
version: 13
lastModified: "2026-12-06T04:28:50.310Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118161475/3.3.12.1.+Sales+CRM+Code+Constants"
parentId: "118095920"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.12. Sales CRM Constants and Configuration"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.12.1. Sales CRM Code Constants

**Approved design —** 2026-10-18

> **Info**
>
> **Amendment** 2026-12-06

## 1\. Closed vocabulary

| Constant | Meaning/values |
| --- | --- |
| SALES\_LEAD\_RATING | HOT, WARM, COLD |
| PROSPECT\_ADMISSION\_STATE | PENDING\_REVIEW, ACCEPTED, REJECTED, WITHDRAWN |
| PROSPECT\_ARCHIVE\_FILTER | ACTIVE, PENDING, ARCHIVED, ALL; ACTIVE means archived\_at IS NULL, not Identity status |
| INITIAL\_SALES\_STAGE | NEW: an accepted prospect starts in NEW (the stored BACKLOG value no longer exists; backlog is calculated: accepted, unarchived, no open target) |
| SALES\_PROSPECT\_STAGE (src/shared/constants/sales-prospect-stages.ts) | NEW (New), CONTACTED (Contacted), DEMO\_REQUESTED (Demo Requested), PROPOSAL\_SENT (Proposal Sent), UNDER\_NEGOTIATION (Under Negotiation), SUBSCRIPTION\_REQUESTED (Subscription Requested), SUBSCRIBED (Subscribed; IB-51, 2026-12-06), LIVE (Live), LOST (Lost), ON\_HOLD (On Hold), REJECTED (Rejected): eleven stages. CLOSED\_LOST was renamed LOST (My Page M1). Forward moves may skip stages up to Subscription Requested. Subscribed is set only by Confirm Payment (3.5.11.24) and Live only by the bank HR Admin's first successful sign-in (TENANT\_FIRST\_SIGN\_IN\_PORT); Update Target Stage cannot move into Subscribed, Live or New, nor out of Subscribed, Live, Lost or Rejected (409 / 4114). |
| SALES\_PROSPECT\_STATUS (src/shared/constants/sales-prospect-stages.ts; IB-51) | PROSPECT (Prospect), ACTIVE (Active), INACTIVE (Inactive), ON\_HOLD (On Hold), LOST (Lost). Derived from the stage, never stored: PROSPECT for New, Contacted, Demo Requested, Proposal Sent, Under Negotiation and Subscription Requested; ACTIVE for Subscribed and Live; ON\_HOLD for On Hold; LOST for Lost and Rejected. INACTIVE belongs to no stage: it is the status of a bank archived through Deactivate Client, whatever its stage. tenants.organisation\_status keeps its three values (PROSPECT, ACTIVE, INACTIVE). |
| PROSPECT\_CONTACT\_KIND | PRIMARY, SECONDARY (3.6.11.2; PO decision C19) |
| SALES\_TARGET\_STATUS | OPEN, CLOSED (Lost or Rejected), COMPLETED (payment confirmed) |
| SALES\_TARGET\_DISPLAY\_STATUS | COMPLETED, CLOSED, OVERDUE, AWAITING\_PAYMENT, AT\_RISK, ON\_TRACK (derived at read time, never stored; first match wins) |
| SALES\_PAYMENT\_STATE | NOT\_SENT, SENT, CONFIRMED |
| SALES\_TARGET\_EVENT\_TYPE | STAGE\_CHANGED, CLOSED, REOPENED, REASSIGNED, TRANSFERRED, PAYMENT\_SENT, PAYMENT\_CONFIRMED (3.6.11.6) |
| PAYMENT\_RECIPIENT | PRIMARY, SECONDARY (the bank contact that receives the payment details) |
| My Page permission codes | SALES\_CRM.TARGET.READ, .UPDATE\_STAGE, .REASSIGN, .REASSIGN\_REQUEST (Executive only), .PAYMENT\_SEND, .PAYMENT\_CONFIRM (Super Admin only), and SALES\_CRM.ORGANISATION\_DETAILS.READ, .UPDATE (Super Admin only); SALES\_CRM.TARGET.ASSIGN from the Sales Pipeline phase 1. Grants in 3.3.12.4. |
| Limits | ASSIGN\_TARGET\_MAX\_PROSPECTS 100; stage, hold, reassignment and request reasons 1 to 500 characters; at most 100 target events in a detail response |
| OWNERSHIP\_REASON | INITIAL\_ASSIGNMENT, APPROVAL\_ASSIGNMENT, MANUAL\_ASSIGNMENT (post-creation assignment/transfer, 3.5.11.10; approved 26 October 2026 as D16) |
| AUDIT\_SOURCE | sales-crm; category SALES\_CRM |
| Eligible prospect owner positions (D4 as amended / D16) | SALES\_HEAD, SALES\_MANAGER, SALES\_EXECUTIVE. Reuse the canonical User Management position codes; no new role, duplicate enum or grant. Current account/role eligibility and caller-specific owner scope still apply. |

## 2\. Error registry

Preserve shared error messages and typed errors. New allocations require repository collision check; table does not prove registration.

| appCode | HTTP | Message |
| --- | --- | --- |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed |
| 0003 | 413 | Request payload too large |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1043 | 403 | Password change required |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2009 | 403 | Recent MFA assurance required |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4101 | 404 | Prospect not found |
| 4102 | 409 | Bank registration number already exists |
| 4103 | 409 | Prospect operation is not permitted in the current state |
| 4104 | 428 | Required Sales CRM request precondition is missing |
| 4105 | 412 | Prospect state changed; refresh and retry |
| 4106 | 422 | Proposed Sales owner is not eligible |
| 4107 | 503 | Sales CRM temporarily unavailable |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4109 | 409 | Sales CRM idempotency key conflicts with an earlier request |
| 4110 | 409 | No eligible prospect reviewer is available |
| 4111 | 409 | Prospect already has an open target |
| 4112 | 409 | Lead rating cannot change once a target is assigned |
| 4113 | 404 | Target not found |
| 4114 | 409 | Stage change is not allowed |
| 4115 | 409 | This target cannot be changed in its current state |
| 4116 | 409 | A reassignment request is already pending for this target |
| 4117 | 409 | Payment details cannot be sent for this target |
| 4118 | 409 | Payment details have not been sent for this target |
| 4119 | 409 | Payment is already confirmed for this target |
| 4120 | 409 | Organisation details are not configured |
| 4121 | 412 | Target state changed; refresh and retry |
| 4122 | 412 | Organisation details changed; refresh and retry |
| 4123 | 409 | A prospect created by a Sales Executive who still owns it can only be assigned to that Executive |
| 4124 | 409 | This prospect has an open target; use Reassign Target |
| 4133 | 403 | Only a Super Admin or Sales Head can restart a closed prospect. |

## 3\. Validation and limits

UUID selectors; repeated/unknown queries/body fields rejected400/0001. Canonical tenant registration trim/NFC/uppercase retaining punctuation; literal escaped search, no wildcard semantics. Header names use shared constants. Lead ratings are code constants, not editable seed rows. Labels/mappings are metadata, not env variables.

## 4\. Audit transitions

Tenant: BANK\_PROSPECT\_IDENTITY\_CREATED, REFERENCE\_ENTRY\_CREATED/UPDATED/ACTIVATED/DEACTIVATED, TIER\_SCHEME\_PUBLISHED (source tenants/category TENANT\_MANAGEMENT). CRM: PROSPECT\_SUBMITTED, PROSPECT\_ACCEPTED, PROSPECT\_REJECTED, PROSPECT\_WITHDRAWN, PROSPECT\_RESUBMITTED, PROSPECT\_ARCHIVED/RESTORED, PROSPECT\_OWNER\_ASSIGNED (sales-crm/SALES\_CRM). Approvals: APPROVAL\_REQUESTED/APPROVED/REJECTED/CANCELLED/REASSIGNED (approvals/APPROVAL). Resource types TENANT, SALES\_PROSPECT, APPROVAL\_REQUEST, REFERENCE\_ENTRY, BANK\_TIER\_SCHEME. Only actual transitions emit; no-op/replay does not. Register publisher and read projection before exposure; safe metadata IDs/revision/status/reasonCode only, never notes/contacts. PROSPECT\_OWNER\_ASSIGNED from 3.5.11.10 carries prospectId, tenantId, ownerUserId, previousOwnerUserId (when there was one) and ownershipReason MANUAL\_ASSIGNMENT.

My Page release (sales-crm/SALES\_CRM, resourceType SALES\_PROSPECT unless stated; keys checked against audit-metadata-projection.ts and audit-producer-catalogue.ts on feat/my-page): TARGET\_ASSIGNED (prospectId, tenantId, targetId, assigneeUserId, periodType, priority), TARGET\_STAGE\_CHANGED, TARGET\_CLOSED and TARGET\_REOPENED (prospectId, tenantId, targetId, fromStage, toStage; Lost and Rejected publish TARGET\_CLOSED only), TARGET\_REASSIGNED and TARGET\_TRANSFERRED (targetId keys plus fromUserId, toUserId), TARGET\_REASSIGNMENT\_REQUESTED (approvalRequestId, proposedAssigneeUserId), TARGET\_PAYMENT\_DETAILS\_SENT (recipientKind PRIMARY or SECONDARY, notificationId), TARGET\_PAYMENT\_CONFIRMED (ownerUserId), and ORGANISATION\_DETAILS\_UPDATED (resourceType SALES\_ORGANISATION\_DETAILS; metadata changedFields, the changed field names only, never values; accountNumber is masked in logs and audit). User Management's USER\_DEACTIVATION\_COMPLETED metadata carries transferredTargetCount and transferredProspectCount (counts only; transferredProspectCount counts every prospect whose owner changed, those of the moved open targets included). Permission and fresh-MFA refusals are audited by Authorization (ACCESS\_DENIED, STEP\_UP\_MFA\_REQUIRED) and are not repeated by Sales CRM.

**Refused-write events (2026-11-01, PO decision C25, docs/decisions/2026-10-31-my-page.md; closes G4).** Sales CRM audits a refused write after the refusing transaction rolled back, in its own short outbox insert, with result DENIED (FAILED only for the 4107 outage, reason DEPENDENCY\_UNAVAILABLE): TARGET\_COMMAND\_REFUSED (resourceType SALES\_TARGET, a new resource type) for Update Stage, Reopen, Reassign, Request Reassignment, Send Payment Details and Confirm Payment; PROSPECT\_COMMAND\_REFUSED (SALES\_PROSPECT) for Assign Target and Assign Prospect Owner; ORGANISATION\_DETAILS\_CHANGE\_REFUSED (SALES\_ORGANISATION\_DETAILS) for Update Organisation Details. Metadata is ids, counts and the operation only (operation, targetId, prospectCount; a bulk Assign Target names the first prospect and the count). The closed failure.reasonCode list has 16 values: PATH\_NOT\_ALLOWED, NOT\_FOUND\_OR\_OUT\_OF\_SCOPE (4101, 4113), STALE\_VERSION (4105, 4121, 4122), TARGET\_NOT\_CHANGEABLE (4115), STAGE\_TRANSITION\_NOT\_ALLOWED (4114), REASSIGNMENT\_PENDING (4116), ASSIGNEE\_NOT\_ELIGIBLE (4106), NO\_ELIGIBLE\_REVIEWER (4110), PAYMENT\_DETAILS\_NOT\_SENDABLE (4117), PAYMENT\_NOT\_SENT (4118), PAYMENT\_ALREADY\_CONFIRMED (4119), ORGANISATION\_DETAILS\_NOT\_CONFIGURED (4120), CREATOR\_MUST\_RECEIVE\_TARGET (4123), CLOSED\_PROSPECT\_RESTART\_NOT\_PERMITTED (4133; added 2026-12-01 (Jira IB-40), PO-approved), OWNER\_CHANGE\_BLOCKED\_BY\_TARGET (4124), DEPENDENCY\_UNAVAILABLE (4107). A malformed request (400), a missing If-Match or Idempotency-Key (428), a rate limit (429) and an unexpected error are not audited. The routes are marked @AuditRefusal and SalesCrmRefusalAuditInterceptor records the event without changing the business answer.

## CRM delegated error subrange

The central 4xxx domain delegates 4100–4199 to Sales CRM. Keep 4101–4124 as published in the registry above (4111 and 4112 from the Sales Pipeline phase 1; 4113–4124 from the My Page release, source docs/blueprint/error-codes.md). This is a registry ownership correction, not a new code allocation or silent change to existing 4001/4002.

## Audit resource mapping and projection reconciliation

| Registered producer | Event family | resourceType |
| --- | --- | --- |
| tenants | BANK\_PROSPECT\_IDENTITY\_CREATED | TENANT |
| tenants | REFERENCE\_ENTRY\_CREATED / UPDATED / ACTIVATED / DEACTIVATED | REFERENCE\_ENTRY |
| tenants | TIER\_SCHEME\_PUBLISHED | BANK\_TIER\_SCHEME |
| sales-crm | PROSPECT\_SUBMITTED / ACCEPTED / REJECTED / WITHDRAWN / RESUBMITTED / ARCHIVED / RESTORED / OWNER\_ASSIGNED | SALES\_PROSPECT |
| sales-crm | TARGET\_ASSIGNED / STAGE\_CHANGED / CLOSED / REOPENED / REASSIGNED / TRANSFERRED / REASSIGNMENT\_REQUESTED / PAYMENT\_DETAILS\_SENT / PAYMENT\_CONFIRMED (each with the TARGET\_ prefix) | SALES\_PROSPECT |
| sales-crm | ORGANISATION\_DETAILS\_UPDATED | SALES\_ORGANISATION\_DETAILS |
| sales-crm | TARGET\_COMMAND\_REFUSED | SALES\_TARGET |
| sales-crm | PROSPECT\_COMMAND\_REFUSED | SALES\_PROSPECT |
| sales-crm | ORGANISATION\_DETAILS\_CHANGE\_REFUSED | SALES\_ORGANISATION\_DETAILS |
| sales-crm | CLIENT\_HR\_ADMIN\_INVITED / CLIENT\_HR\_ADMIN\_INVITATION\_RESENT / CLIENT\_UPDATED / CLIENT\_DEACTIVATED / CLIENT\_RESTORED / CLIENT\_WENT\_LIVE (IB-51; metadata tenantId and prospectId; actor the signing-in HR Admin; written in the login's transaction) / CLIENT\_COMMAND\_REFUSED | SALES\_CLIENT |
| approvals | APPROVAL\_REQUESTED / APPROVED / REJECTED / CANCELLED / REASSIGNED | APPROVAL\_REQUEST |

Expand slash-separated suffixes using the full event prefix shown. Emit only actual implemented transitions. Metadata may contain only explicitly registered safe IDs, state/reason codes, revisions and counts; never free-text notes, contact values or request bodies. The exact per-event key allow-list must be copied and checked against audit-metadata-projection.ts and publisher validation before final acceptance. That source file was not supplied with this report, so no code-derived key table is asserted by this publication. Unknown keys remain undisclosed; do not relax central Audit validation.

## Change note — 2026-11-01

Error registry extended with 4111–4124 and the audit sections with the My Page target and organisation-details events, from docs/blueprint/error-codes.md and the code on local branch feat/my-page. Local validation only; GitHub CI and deployment unverified. Publication is not evidence.

2026-11-01 (My Page gap review, PO decision C25): the audit section now lists the refused-write events TARGET\_COMMAND\_REFUSED, PROSPECT\_COMMAND\_REFUSED and ORGANISATION\_DETAILS\_CHANGE\_REFUSED, the new resource type SALES\_TARGET and the closed list of 15 reason codes; the earlier statement that these refusals publish no event is withdrawn.

## Change note - Active Clients, 2026-11-01 (built locally 2026-11-01, not pushed, not deployed)

**Built 2026-11-01 (Active Clients slice 4, branch feat/active-clients, commit 75d900b).** Local validation only: not pushed, not deployed, GitHub CI not run. Source: docs/decisions/2026-11-01-active-clients.md (build log: slice 4 and the review rulings R1 to R5); PO-approved 2026-11-01. The full Active Clients vocabulary, permissions, operations, audit events and limits are on 3.3.12.6 Active Clients Constants; the one new setting (SALES\_CRM\_CLIENTS\_PAGE\_DEFAULT\_LIMIT) is on 3.3.12.7. Error registry additions (Sales CRM; BUILT, each an exception under src/modules/sales-crm/domain/ and a row in docs/blueprint/error-codes.md; next free code is 4130):

| Code | HTTP | Message | When |
| --- | --- | --- | --- |
| 4125 | 404 | Client not found | The tenant id is unknown or names a bank that is still a PROSPECT |
| 4126 | 409 | This client is not active | Invite, resend, edit or deactivate on an INACTIVE client |
| 4127 | 409 | This client is not archived | Restore of a client that is not INACTIVE |
| 4128 | 409 | An HR Admin has already been invited for this client | A PENDING (unexpired) invitation or an ACTIVE first user exists |
| 4129 | 409 | There is no pending HR Admin invitation to resend | None, expired, revoked or accepted |

Existing code 4103 is also returned by Assign Target, Edit Prospect, Archive Prospect and Restore Archived Prospect when the prospect's bank is no longer a PROSPECT (a LIVE or ACTIVE bank leaves the pipeline). No audit-transition or resource-mapping row changes other than the new resource type SALES\_CLIENT (resource id the tenant id) and the five CLIENT\_\* events listed on 3.3.12.6.

Built 2026-11-01: the sixth Active Clients event is CLIENT\_COMMAND\_REFUSED (resource type SALES\_CLIENT, resource id the tenant id), the refusal event of the five client commands, published after the refusing transaction rolled back with result DENIED or FAILED and a closed reason: CLIENT\_NOT\_ACTIVE, CLIENT\_NOT\_INACTIVE, HR\_ADMIN\_ALREADY\_INVITED, HR\_ADMIN\_INVITATION\_NOT\_RESENDABLE, HR\_ADMIN\_EMAIL\_UNAVAILABLE, RESEND\_COOLDOWN, RESEND\_LIMIT, REGISTRATION\_NUMBER\_TAKEN, PATH\_NOT\_ALLOWED (PO review ruling R4). A missing permission or step-up MFA is audited by Authorization and not repeated. The reused Identity codes 1054, 1059 and 1060 are Identity's own UserCannotBeInvitedException, InvitationResendCooldownException and InvitationResendLimitExceededException.

## Change note - 4133, 2026-12-01 (Jira IB-40, built locally, not pushed, not deployed)

Code 4133, HTTP 403, `ClosedProspectRestartNotPermittedException`, message "Only a Super Admin or Sales Head can restart a closed prospect." Meaning: Assign Target (3.5.11.13) names a Lost or Rejected prospect and the caller is a Sales Manager (an Executive is refused earlier with 2008); the whole batch is refused and nothing is written. Allocated 2026-12-01 for IB-40; PO-approved 2026-12-01 (docs/decisions/2026-12-01-closed-prospect-restart.md). The refusal is audited as PROSPECT\_COMMAND\_REFUSED (operation ASSIGN\_TARGET) with the new closed reason CLOSED\_PROSPECT\_RESTART\_NOT\_PERMITTED, which brings the closed reason list from 15 to 16 values. Local unit tests only.
