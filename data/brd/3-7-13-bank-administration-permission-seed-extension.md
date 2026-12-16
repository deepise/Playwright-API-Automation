---
pageId: "154861636"
title: "3.7.13. Bank Administration Permission Seed Extension"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-05T03:26:17.583Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/154861636/3.7.13.+Bank+Administration+Permission+Seed+Extension"
parentId: "97550339"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap","3.7.1. Role Data Seeder"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.13. Bank Administration Permission Seed Extension

**Approved design 2026-11-23 (PO). Amended 2026-12-05: adds BANK\_USER.READ (PO ruling E6).** Publication is not code, migration, seed, CI or deployment evidence; BANK\_USER.READ is built in the executable catalogue and validated locally (unit and end to end tests), not pushed or deployed. Source: 3.5.4.0.1. Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA3, BA4); Authorization permission checks per the 3.5.2. RBAC & Authorization API Index [[3.5.2. RBAC & Authorization API Index]]. Extends 3.7.12. Prospect and Approval Permission Seed Extension [[3.7.12. Prospect and Approval Permission Seed Extension]] in the same way: new definitions and grants only, no existing grant changes.

## 1\. New executable permission definitions

| Permission | Resource/action | Sensitive / step-up | Grants |
| --- | --- | --- | --- |
| BANK\_PROFILE.READ | BANK\_PROFILE / READ | false / false | Super Admin, BANK\_HR\_HEAD, BANK\_TECH\_ADMIN, BANK\_BOARD\_DIRECTOR |
| BANK\_PROFILE.UPDATE | BANK\_PROFILE / UPDATE | true / false | Super Admin, BANK\_HR\_HEAD |
| BANK\_FACT\_SHEET.READ | BANK\_FACT\_SHEET / READ | false / false | Super Admin, BANK\_HR\_HEAD, BANK\_TECH\_ADMIN, BANK\_BOARD\_DIRECTOR |
| BANK\_FACT\_SHEET.UPDATE | BANK\_FACT\_SHEET / UPDATE | true / false | Super Admin, BANK\_HR\_HEAD |
| BANK\_ORG\_STRUCTURE.READ | BANK\_ORG\_STRUCTURE / READ | false / false | Super Admin, BANK\_HR\_HEAD, BANK\_TECH\_ADMIN, BANK\_BOARD\_DIRECTOR |
| BANK\_ORG\_STRUCTURE.MANAGE | BANK\_ORG\_STRUCTURE / MANAGE | true / false | Super Admin, BANK\_HR\_HEAD |
| BANK\_USER.READ | BANK\_USER / READ | false / false | Super Admin, BANK\_HR\_HEAD, BANK\_TECH\_ADMIN, BANK\_BOARD\_DIRECTOR, BANK\_REGIONAL\_MANAGER, BANK\_BRANCH\_MANAGER |

MANAGE covers create, update, deactivate and import of regions and branches. The step-up flag is false on all seven: fresh MFA (2009 when missing) is enforced in the routes for Apply Regions and Branches Import and for region and branch deactivation (BA4), not by the permission flag. The sensitive flag is true on UPDATE and MANAGE only. BANK\_USER.READ gates the four bank user reads (3.5.3.24 to 3.5.3.27).

## 2\. Scope and business policies

Permission possession is necessary but insufficient. Bank roles are evaluated at the TENANT scope of the requested bank (BA1, BA3): a holder at another bank, or a request whose tenantId is not the holder's own bank, is refused 403/2008 without disclosing existence. The one exception is BANK\_USER.READ (PO ruling R1, 2026-12-05): a Regional Manager or Branch Manager holds it at REGION or BRANCH scope, and the bank user reads accept any scope inside the requested bank, so every holder reads the whole bank's directory. Super Admin holds all seven at PLATFORM scope through the Super Admin catalogue (ALL\_ACTIVE\_CATALOGUE\_PERMISSIONS), so no explicit Super Admin rows beyond the catalogue are authored. Current Authorization is authoritative; unavailable is 503/2020. The other bank user APIs reuse USER.INVITE, USER.UPDATE, USER.DEACTIVATE and the role-assignment permissions and are not changed here; the four bank user reads use BANK\_USER.READ and no longer USER.READ.

## 3\. Expected seed totals

| Role | New rows | Permissions |
| --- | --- | --- |
| BANK\_HR\_HEAD | 7 | all seven |
| BANK\_TECH\_ADMIN | 4 | BANK\_PROFILE.READ, BANK\_FACT\_SHEET.READ, BANK\_ORG\_STRUCTURE.READ, BANK\_USER.READ |
| BANK\_BOARD\_DIRECTOR | 4 | BANK\_PROFILE.READ, BANK\_FACT\_SHEET.READ, BANK\_ORG\_STRUCTURE.READ, BANK\_USER.READ |
| BANK\_REGIONAL\_MANAGER | 1 | BANK\_USER.READ |
| BANK\_BRANCH\_MANAGER | 1 | BANK\_USER.READ |
| Super Admin (PLATFORM, through the catalogue) | 7 (implicit) | all seven |
| **Total** | **24** | +7 permissions |

This extension adds 7 permissions and 17 explicit role-permission rows (BANK\_HR\_HEAD 7, BANK\_TECH\_ADMIN 4, BANK\_BOARD\_DIRECTOR 4, BANK\_REGIONAL\_MANAGER 1, BANK\_BRANCH\_MANAGER 1) plus 7 implicit Super Admin entries through the catalogue, 24 in total. BANK\_USER.READ is the seventh permission, added on 2026-12-05 (PO ruling E6, repository decision record docs/decisions/2026-12-05-bank-user-reads.md); BANK\_AUDITOR does not hold it. The baseline at 3.7.12 [[3.7.12. Prospect and Approval Permission Seed Extension]] is 65 permissions and 170 rows, but other branches change the catalogue (for example the Sales Performance REPORT.EXPORT revocation), so the totals must be recounted from the integrated executable catalogue (system-permission-catalogue.ts, system-role-permission-catalogue.ts and system-role-permission-catalogue.spec.ts) at build time and any unexplained mismatch fails the build; on the branch that builds the bank user reads the executable catalogue counts 72 permissions and 193 baseline rows. No other role gains a permission; no Department or user-invitation grant changes.

## 4\. Stable identities and validation

Use the existing permission-seeder UUID convention; inspect it before adding IDs and do not create another namespace for established authorization rows. Verify unique resource/action keys. Register the four new resources (BANK\_PROFILE, BANK\_FACT\_SHEET, BANK\_ORG\_STRUCTURE, BANK\_USER) and the actions READ, UPDATE and MANAGE in code and in the SQL constraints, and update the drift specs that compare the catalogue with the constants and constraints. Seeder idempotency is as in 3.7.12: status ACTIVE on first creation, ordinary reruns insert missing rows and preserve operational revocations, and version, cache and Audit rules remain central. The anti-lockout permission set is unchanged and none of these permissions is a protected-administration requirement. Tests cover each role's grants at its own bank, denial at another bank, Super Admin at PLATFORM, a revoked grant and the fresh-MFA checks of BA4 in the routes.

## Executable seed descriptors

| permission\_code | permission\_name | description | resource\_code | action\_code | is\_sensitive | requires\_step\_up\_mfa |
| --- | --- | --- | --- | --- | --- | --- |
| BANK\_PROFILE.READ | Read Bank Details | Allows reading the bank's details (Bank Information) at the actor's bank. | BANK\_PROFILE | READ | false | false |
| BANK\_PROFILE.UPDATE | Update Bank Details | Allows updating the bank's details at the actor's bank, except organisation type, tier and tenant code. | BANK\_PROFILE | UPDATE | true | false |
| BANK\_FACT\_SHEET.READ | Read Fact Sheet | Allows reading the bank's fact sheet at the actor's bank. | BANK\_FACT\_SHEET | READ | false | false |
| BANK\_FACT\_SHEET.UPDATE | Update Fact Sheet | Allows updating the bank's fact sheet at the actor's bank. | BANK\_FACT\_SHEET | UPDATE | true | false |
| BANK\_ORG\_STRUCTURE.READ | Read Regions and Branches | Allows listing and reading the bank's regions and branches at the actor's bank. | BANK\_ORG\_STRUCTURE | READ | false | false |
| BANK\_ORG\_STRUCTURE.MANAGE | Manage Regions and Branches | Allows creating, updating, deactivating and importing the bank's regions and branches at the actor's bank. | BANK\_ORG\_STRUCTURE | MANAGE | true | false |
| BANK\_USER.READ | Read Bank Users | Allows reading the bank's user directory (list, summary, filter options and user details) at the actor's bank, at TENANT scope or at a REGION or BRANCH scope inside it. | BANK\_USER | READ | false | false |

Resource and action are separate dot-free identifiers; the public permission\_code retains the dot. Names and descriptions above are proposed and are final once the seed descriptors are reviewed at build.
