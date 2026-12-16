---
pageId: "118030430"
title: "3.7.12. Prospect and Approval Permission Seed Extension"
spaceKey: "MIDAS"
version: 10
lastModified: "2026-11-01T12:31:04.951Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118030430/3.7.12.+Prospect+and+Approval+Permission+Seed+Extension"
parentId: "97550339"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap","3.7.1. Role Data Seeder"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.12. Prospect and Approval Permission Seed Extension

**Approved design —** 2026-10-18

**Amended 2026-10-30 (PO decisions of the Sales Pipeline phase 1, docs/decisions/2026-10-29-sales-pipeline-phase-1.md); implemented on local branch feat/sales-pipeline, local validation only.** Five permissions are added (sections 1, 3 and the descriptor table); the fresh baseline is now 52 permissions and 134 role-permission tuples. TENANT.UPDATE is not used for Archive or Restore.

**Amended 2026-11-01 (My Page release, docs/decisions/2026-10-31-my-page.md M13, C5, C20); implemented on local branch feat/my-page, local validation only; GitHub CI and deployment unverified.** Eight permissions are added (SALES\_CRM.TARGET.READ, .UPDATE\_STAGE, .REASSIGN, .REASSIGN\_REQUEST, .PAYMENT\_SEND, .PAYMENT\_CONFIRM and SALES\_CRM.ORGANISATION\_DETAILS.READ, .UPDATE) and the Sales Manager gains APPROVAL.DECIDE (only for the reassignment requests routed to them, by policy). The fresh baseline is now 60 permissions and 159 role-permission rows (system-role-permission-catalogue.spec.ts).

## 1\. New executable permission definitions

| Permission | Resource/action | Sensitive / step-up | PLATFORM grants |
| --- | --- | --- | --- |
| SALES\_CRM.PROSPECT.ASSIGN | SALES\_CRM\_PROSPECT / ASSIGN | true / true | Super Admin, Head, Manager |
| APPROVAL.READ | APPROVAL / READ | false / false | Super Admin, Head, Manager, Executive |
| APPROVAL.DECIDE | APPROVAL / DECIDE | true / true | Super Admin, Head, Manager (a Manager decides only the reassignment requests routed to them) |
| SALES\_CRM.PROSPECT.UPDATE | SALES\_CRM\_PROSPECT / UPDATE | true / false | Super Admin, Head |
| SALES\_CRM.PROSPECT.ARCHIVE | SALES\_CRM\_PROSPECT / ARCHIVE | true / true | Super Admin, Head |
| SALES\_CRM.PROSPECT.RESTORE | SALES\_CRM\_PROSPECT / RESTORE | true / true | Super Admin only (through the catalogue) |
| SALES\_CRM.PROSPECT.VIEW\_PENDING | SALES\_CRM\_PROSPECT / VIEW\_PENDING | false / false | Super Admin, Head |
| SALES\_CRM.TARGET.ASSIGN | SALES\_CRM\_TARGET / ASSIGN | true / true | Super Admin, Head, Manager |
| SALES\_CRM.TARGET.READ | SALES\_CRM\_TARGET / READ | false / false | Super Admin, Head, Manager, Executive |
| SALES\_CRM.TARGET.UPDATE\_STAGE | SALES\_CRM\_TARGET / UPDATE\_STAGE | false / false | Super Admin, Head, Manager, Executive |
| SALES\_CRM.TARGET.REASSIGN | SALES\_CRM\_TARGET / REASSIGN | true / true | Super Admin, Head, Manager |
| SALES\_CRM.TARGET.REASSIGN\_REQUEST | SALES\_CRM\_TARGET / REASSIGN\_REQUEST | false / false | Super Admin, Executive (the Executive request is the only grant to a role; a Head or Manager reassigns directly) |
| SALES\_CRM.TARGET.PAYMENT\_SEND | SALES\_CRM\_TARGET / PAYMENT\_SEND | false / false | Super Admin, Head, Manager, Executive |
| SALES\_CRM.TARGET.PAYMENT\_CONFIRM | SALES\_CRM\_TARGET / PAYMENT\_CONFIRM | true / true | Super Admin only (through the catalogue) |
| SALES\_CRM.ORGANISATION\_DETAILS.READ | SALES\_CRM\_ORGANISATION\_DETAILS / READ | false / false | Super Admin, Head, Manager, Executive (everyone who holds PAYMENT\_SEND) |
| SALES\_CRM.ORGANISATION\_DETAILS.UPDATE | SALES\_CRM\_ORGANISATION\_DETAILS / UPDATE | true / true | Super Admin only (through the catalogue) |

## 2\. Scope and business policies

Permission possession is necessary but insufficient. ASSIGN (D4 as amended 26 October 2026, D16): Super Admin any eligible Head, Manager or Executive; Head themself or an eligible Manager or Executive in their own downline; Manager themself or an Executive in their own downline; Executive none. It covers creation-time nomination (3.5.11.1) and post-creation assignment or transfer (3.5.11.10); a transfer needs both owners in the caller’s downline (themself included) unless the caller is Super Admin. DECIDE: exact current routed eligible reviewer, or approved Super Admin routing/oversight policy, never self-review. Super Admin cannot silently bypass a currently routed Head; reassign through published route if policy requires. READ: scoped maker/reviewer/admin data, not global PII from any permission holder. Catalogues: actual current Super Admin + existing TENANT.UPDATE, fresh MFA. Ordinary create/read uses existing TENANT.CREATE/TENANT.READ metadata; do not silently change their sensitivity flags.

My Page permissions (PO rulings of 2026-10-31 and 2026-11-01): possession is necessary but insufficient. A Head, Manager or Executive sees and acts only on the targets assigned to themself (TARGET.READ, UPDATE\_STAGE, PAYMENT\_SEND); a Super Admin sees every target and holds every My Page code. Only a Super Admin may assign a target to a Head. TARGET.REASSIGN: Super Admin to any eligible Head, Manager or Executive, Head within the downline, Manager within the downline, never to the current assignee; a target in Awaiting Payment is reassigned only by a Super Admin. TARGET.REASSIGN\_REQUEST is held by Executives only and asks Approvals (TARGET\_REASSIGNMENT) to move the target to a peer Executive under the same direct manager. PAYMENT\_CONFIRM and ORGANISATION\_DETAILS.UPDATE are Super Admin only. Reassign, Confirm Payment and Update Organisation Details need fresh MFA; stage updates, Reopen, reassignment requests and Send Payment Details do not.

## 3\. Expected seed totals

Three definitions of 18 October brought 44 to 47; the Sales Pipeline phase 1 (2026-10-29) added five more (PROSPECT.UPDATE, .ARCHIVE, .RESTORE, .VIEW\_PENDING and TARGET.ASSIGN) for 52; the My Page release (2026-11-01) adds eight more, so the fresh total is 60 system permissions. Eleven roles and 19 delegation tuples unchanged. Role-permission rows: 159 in total per system-role-permission-catalogue.spec.ts (Super Admin 60 through the catalogue; Sales Head 22 listed, Sales Manager 18, Sales Executive 12). My Page grants: Head and Manager READ, UPDATE\_STAGE, REASSIGN, PAYMENT\_SEND and ORGANISATION\_DETAILS.READ, plus APPROVAL.DECIDE for the Manager; Executive READ, UPDATE\_STAGE, REASSIGN\_REQUEST, PAYMENT\_SEND and ORGANISATION\_DETAILS.READ (24 new rows with Super Admin's eight). RESTORE, PAYMENT\_CONFIRM and ORGANISATION\_DETAILS.UPDATE are granted only through the Super Admin's catalogue. The 134 published on 2026-10-30 differs by one from the 135 asserted by the spec before this release; derive from actual integrated seed data and fail on unexplained mismatch. No Department/user invitation grants change. Operator-revoked rows remain revoked on ordinary reruns, and version/cache/Audit rules remain central.

## 4\. Stable identities and validation

Use the existing permission-seeder UUID convention; inspect it before adding IDs, do not create another namespace for established authorization rows. Verify unique resource/action keys and register new resources/actions in code/constraints. Anti-lockout permission set unchanged; none of these new business permissions is automatically a protected-administration requirement. Tests cover Executive no assignment/decision, Head unrelated-review denial, Manager downline, revoked grants and MFA freshness.

## Catalogue GET versus mutation assurance

Catalogue GET/list uses actual eligible Super Admin+TENANT.READ, no fresh MFA. Catalogue POST/PATCH/activate/deactivate and tier PUT use actual eligible Super Admin+TENANT.UPDATE with requires\_step\_up\_mfa=true. This is security metadata and gate selection; the permission and mapping totals are now 52 and 134 (see section 3).

## Executable seed descriptors — 19 October 2026

| permission\_code | permission\_name | description | resource\_code | action\_code | is\_sensitive | requires\_step\_up\_mfa |
| --- | --- | --- | --- | --- | --- | --- |
| SALES\_CRM.PROSPECT.ASSIGN | Assign Prospect Owner | Allows assigning or transferring the owner of a prospect to an eligible Sales Head, Manager or Executive within the actor’s authorized sales scope. | SALES\_CRM\_PROSPECT | ASSIGN | true | true |
| APPROVAL.READ | Read Approval Requests | Allows reading approval requests within the actor’s current maker, reviewer or platform oversight scope. | APPROVAL | READ | false | false |
| APPROVAL.DECIDE | Decide Approval Requests | Allows eligible routed reviewers to approve or reject requests and eligible platform administrators to reassign pending reviewers under policy. | APPROVAL | DECIDE | true | true |
| SALES\_CRM.PROSPECT.UPDATE | Update Prospect | Allows a Sales Head to edit any prospect's details within the actor's authorized sales scope. A Manager or Executive edits only their own pending prospect, authorized by TENANT.CREATE. | SALES\_CRM\_PROSPECT | UPDATE | true | false |
| SALES\_CRM.PROSPECT.ARCHIVE | Archive Prospect | Allows archiving (dropping) an accepted prospect with a mandatory note, removing it from the pipeline while keeping it restorable. | SALES\_CRM\_PROSPECT | ARCHIVE | true | true |
| SALES\_CRM.PROSPECT.RESTORE | Restore Prospect | Allows restoring an archived prospect to the pipeline. | SALES\_CRM\_PROSPECT | RESTORE | true | true |
| SALES\_CRM.PROSPECT.VIEW\_PENDING | View Pending Prospects | Allows listing and reading every prospect that is pending approval, not only the actor's own. | SALES\_CRM\_PROSPECT | VIEW\_PENDING | false | false |
| SALES\_CRM.TARGET.ASSIGN | Assign Target | Allows assigning acquisition targets, and with each the prospect owner, to an eligible Sales Manager or Executive within the actor's authorized sales scope. | SALES\_CRM\_TARGET | ASSIGN | true | true |
| SALES\_CRM.TARGET.READ | Read Targets | Allows reading My Page targets within the actor's own scope (a Super Admin reads every target). | SALES\_CRM\_TARGET | READ | false | false |
| SALES\_CRM.TARGET.UPDATE\_STAGE | Update Target Stage | Allows moving a target bank through the sales stages and reopening it. | SALES\_CRM\_TARGET | UPDATE\_STAGE | false | false |
| SALES\_CRM.TARGET.REASSIGN | Reassign Target | Allows moving a target, and with it the prospect owner, to an eligible user within the actor's authorized sales scope. | SALES\_CRM\_TARGET | REASSIGN | true | true |
| SALES\_CRM.TARGET.REASSIGN\_REQUEST | Request Target Reassignment | Allows an Executive to ask their manager to reassign one of the Executive's targets. | SALES\_CRM\_TARGET | REASSIGN\_REQUEST | false | false |
| SALES\_CRM.TARGET.PAYMENT\_SEND | Send Payment Details | Allows emailing the organisation's payment details to a target bank's contact. | SALES\_CRM\_TARGET | PAYMENT\_SEND | false | false |
| SALES\_CRM.TARGET.PAYMENT\_CONFIRM | Confirm Payment | Allows confirming a bank payment, which completes the target and makes the bank Live. | SALES\_CRM\_TARGET | PAYMENT\_CONFIRM | true | true |
| SALES\_CRM.ORGANISATION\_DETAILS.READ | Read Organisation Details | Allows reading the organisation's entity and bank details used in payment emails. | SALES\_CRM\_ORGANISATION\_DETAILS | READ | false | false |
| SALES\_CRM.ORGANISATION\_DETAILS.UPDATE | Update Organisation Details | Allows changing the organisation's entity and bank details used in payment emails. | SALES\_CRM\_ORGANISATION\_DETAILS | UPDATE | true | true |

Status ACTIVE on first creation. Use existing stable permission IDs and seeder reconciliation policy. Resource and action are separate dot-free identifiers; the public permission\_code retains dots. These definitions bring the fresh baseline to 47; ordinary reruns preserve operational revocations.

Seed alignment — 2026-10-26

## Change note — 2026-11-01

My Page release: eight permissions, their grants and the Manager's APPROVAL.DECIDE added from the seeded catalogues (system-permission-catalogue.ts, system-role-permission-catalogue.ts) on local branch feat/my-page; totals 60 permissions and 159 rows. The TARGET.READ description above states the own-scope rule (PO ruling C20); the seeded description in the code still reads "own and downline scope" and is listed as a code follow-up. Local validation only; GitHub CI and deployment unverified.

## Active Clients permissions - Built 2026-11-01 (slice 3)

**Built 2026-11-01 (Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Source: docs/decisions/2026-11-01-active-clients.md (Constants, Permissions and role grants, Build log: slice 3); PO-approved 2026-11-01. Files changed: system-permission-code.ts, system-permission-catalogue.ts, system-role-permission-catalogue.ts and their drift specs. Resource SALES\_CRM\_CLIENT: five new permission definitions, no migration.

| Permission | Resource | Step-up MFA | Super Admin | Sales Head | Sales Manager | Sales Executive |
| --- | --- | --- | --- | --- | --- | --- |
| SALES\_CRM.CLIENT.READ | SALES\_CRM\_CLIENT | no (passive; requiresStepUpMfa false) | yes | yes | yes | yes |
| SALES\_CRM.CLIENT.INVITE\_HR\_ADMIN | SALES\_CRM\_CLIENT | yes | yes (any client) | yes (own clients only) | yes (own only) | yes (own only) |
| SALES\_CRM.CLIENT.UPDATE | SALES\_CRM\_CLIENT | yes | yes | no | no | no |
| SALES\_CRM.CLIENT.DEACTIVATE | SALES\_CRM\_CLIENT | yes | yes | no | no | no |
| SALES\_CRM.CLIENT.RESTORE | SALES\_CRM\_CLIENT | yes | yes | no | no | no |

Grants as the record states them: Sales Head, Sales Manager and Sales Executive each gain SALES\_CRM.CLIENT.READ and SALES\_CRM.CLIENT.INVITE\_HR\_ADMIN (two grants each); Super Admin receives all five through ALL\_ACTIVE\_CATALOGUE\_PERMISSIONS. No other role is granted any of the five. Super Admin-only operations (UPDATE, DEACTIVATE, RESTORE) also confirm the actual Super Admin inside the transaction (PLATFORM\_SUPER\_ADMIN\_AUTHORITY), so a grant to another role would not widen them. The owner rule for INVITE\_HR\_ADMIN is Sales CRM's, not Authorization's: the permission is held by four roles, ownership is a Sales fact. The invitation permission carries the same step-up MFA as Send User Invitation (stale MFA is 403 / 2009).

**Totals after slice 3 (feat/active-clients).** Counted from the executable catalogue: 65 permissions (60 to 65) and 170 role-permission baseline rows (159 to 170: eleven new rows, five Super Admin and two each for Sales Head, Sales Manager and Sales Executive). These totals do not include the separate feat/sales-performance change below (SALES\_HEAD REPORT.EXPORT removed, catalogue 159 to 158), which is on another local branch; the combined count is to be recounted when the branches meet.

## Sales Performance: REPORT.EXPORT is Super Admin only - Designed 2026-11-01, not built

PO ruling 2026-11-01 (docs/decisions/2026-11-01-sales-performance.md T4, ADR-0067): only the Super Admin may export Sales Performance. The seeded SALES\_HEAD mapping of REPORT.EXPORT is therefore removed. No new permission is created; REPORT.READ is unchanged and is held by all four Sales roles.

| Item | Change |
| --- | --- |
| Catalogue | REPORT.EXPORT is removed from the SALES\_HEAD baseline in SYSTEM\_ROLE\_PERMISSION\_CATALOGUE. The bank roles that hold it (BANK\_BOARD\_DIRECTOR, BANK\_REGIONAL\_MANAGER) are not touched. |
| Existing databases | The seeder only ever adds mappings and never revokes, so the catalogue change alone fixes fresh databases only. A new append-only migration (20261101120000\_sales\_head\_report\_export\_revoke) sets the existing SALES\_HEAD / REPORT.EXPORT role\_permissions row to REVOKED (revoked\_at set, revoked\_by null) and increments that role's permission\_version only when a row changed. It is idempotent. |
| Defence in depth | The export route also requires the Super Admin path in code (3.5.11.39), so a stale grant cannot export. |
| Seed totals | The expected SALES\_HEAD permission count of section 3 drops by one. |

**Update 2026-11-01:** the catalogue change and the migration 20261101120000\_sales\_head\_report\_export\_revoke are **built locally on branch feat/sales-performance** (SALES\_HEAD baseline 22 to 21 permissions, catalogue 159 to 158; a fresh-database integration test proves the Head cannot export). Not pushed or deployed. This supersedes "not built" above.
