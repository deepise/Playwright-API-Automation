---
pageId: "112295962"
title: "3.6.3. User Management"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-10-18T11:24:50.658Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/112295962/3.6.3.+User+Management"
parentId: "4816905"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.3. User Management

**Table of Contents**

> **Info**
>
> Approved create-user amendment — 2026-10-17

## 1\. Purpose

Own business profiles, primary position and effective reporting-line history; coordinate administrative workflows. Identity owns users/credentials/invitations, Authorization owns grants/scopes, Tenant Management owns bank identity, Sales owns prospect ownership/targets. No duplicate identity/security fields.

## 2\. Current Flexible Hierarchy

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

## 3\. Entity Index

| Number | Entity | Store | Purpose | State |
| --- | --- | --- | --- | --- |
| 3.6.3.1 | user\_business\_profiles | SQL | One primary business profile per global user; nullable employee fields | Reported implemented on the integration/local feature slices; see 3.5.0 for evidence |
| 3.6.3.2 | user\_reporting\_lines | SQL | Pending/effective/history reporting relation | Reported implemented on the integration/local feature slices; see 3.5.0 for evidence |
| 3.6.3.3 | departments [[3.6.3.3. Departments]] | SQL | Managed metadata catalogue | Reported implemented through PR #125; local validation only |
| 3.6.3.4 | department_role_mappings [[3.6.3.4. Department Role Mappings]] | SQL | Applicable role departments/defaults | Reported implemented through PR #125; local validation only |

## 4\. Lifecycle and Cross-Module Transactions

Invite user+profile+PENDING reporting intent+pending Authorization plan+encrypted Notifications work share explicit SQL UOW through owning ports. Activation and administrative hierarchy changes revalidate current authority and Identity eligibility. No foreign repository imports, independent commits or provider calls inside SQL.

## 5\. Model Scope

This slice defines internal Sales hierarchy and the actual Super Admin root profile. Bank membership, Bank HR deletion/restoration scope and full bulk-import business models remain pending their separate product decisions. No region/branch grant inferred from employee state or reporting relation.

## 6\. Related APIs

Eligible reporting managers [[3.5.3.2. List Eligible Reporting Managers API Specification]]

Send User Invitation [[3.5.1.16. Send User Invitation API Specification]]

List Users [[3.5.3.1. List Users API Specification]]

## 7\. Audit, Security and Jobs

Preserve relationship and actor history, publish only registered business transitions through durable Audit. Snapshot actor/affected user/source using structured context, no raw PII metadata. Eligibility derives from current state on read; no hierarchy cron job or automatic reparenting job. Notification delivery recovery remains Notifications-owned.

## Detailed entity references

3.6.3.1 User Business Profiles [[3.6.3.1. User Business Profiles]]

3.6.3.2 User Reporting Lines [[3.6.3.2. User Reporting Lines]]

3.3.4 User Management Constants & Configuration [[3.3.4. User Management Constants & Configuration]]

## Related seeder amendments

Role Assignment Rules [[3.7.4. Role Assignment Rules Data Seeder]]

Role Permissions [[3.7.3. Role Permission Data Seeder]]

Super Admin Bootstrap [[3.7.8. Super Admin Bootstrap Data Seeder]]

## Department entities and release migration

3.6.3.3. Departments [[3.6.3.3. Departments]]; 3.6.3.4. Department Role Mappings [[3.6.3.4. Department Role Mappings]]; 3.7.9. Department Data Seeder [[3.7.9. Department Data Seeder]]; 3.7.10. Department Role Mapping Data Seeder [[3.7.10. Department Role Mapping Data Seeder]]. The first two model pages define existing entities with new amendments pending. Bank tenant employment is deliberately not added here.

- Preflight refuses duplicate legacy/new roles, ambiguous existing codes, unsupported profile departments or non-Sales records with no approved backfill. Do not insert a second role and move assignments or let seeders recreate the legacy role.

- Update source enums, validators, DTO/Swagger examples, seed catalogue references, tests, comments, repository Markdown, FE role-code references and current Confluence guidance. Historical immutable Audit documents and historical event snapshots retain event-time values.

- Only after migrations and the role rename: seed permissions/roles, departments, role mappings, bootstrap. Ordinary seed reruns insert missing records but preserve operational statuses and administrator-managed department names/defaults/mappings. Fixed Sales relationships are verified; conflicts stop safely.

## Employee-code and status amendment

3.6.3.1 User Business Profiles [[3.6.3.1. User Business Profiles]] now defines generated, immutable employee\_code with a global filtered unique index and database sequence. Identity UUIDs remain primary keys. No new employee-code table is required. Canonical account status remains Identity-owned; PENDING/ACTIVE/INACTIVE are derived directory labels, not another SQL entity or independent lifecycle. Bank employee identity remains deferred to tenant membership. See 3.5.3.0 decisions [[3.5.3.0. Create User and Department Contract Decisions]]. Implementation pending.

## Directory/team read model and derived joining date

Add 3.6.3.5 User Directory and Team Read Model [[3.6.3.5. User Directory and Team Read Model]] as a logical query model, not a fifth storage table. The original four storage entities are Profiles,Reporting Lines,Departments and Department Role Mappings; the lifecycle extension adds User Management Actions as the fifth. Retire profile.date\_of\_joining in the reset baseline; dateOfJoining is derived from Identity first activated\_at. New source 3.6.1.14 [[3.6.1.14. User Directory Projection (Published Read View)]] is Identity-owned.

## Lifecycle storage and read-model inventory

New SQL table 3.6.3.6 User Management Actions [[3.6.3.6. User Management Actions]] stores successful operational provenance/private reason notes. New 3.6.3.7 User Management Version and Deactivation Impact [[3.6.3.7. User Management Version and Deactivation Impact Read Model]] is a logical model,not a second preview table. Current inventory:five storage entities and two logical read-model pages(.5/.7). Identity remains the sole account/contact/status store. No CRM physical ownership/target model is invented here. Core lifecycle schema is reported implemented locally; the CRM-dependent operations remain NOT STARTED/unexposed.

## 18 October 2026 — current model inventory and migration baseline

Five storage entities: 3.6.3.1 User Business Profiles, 3.6.3.2 User Reporting Lines, 3.6.3.3 Departments, 3.6.3.4 Department Role Mappings and 3.6.3.6 User Management Actions. Two logical read models: 3.6.3.5 Directory/Team and 3.6.3.7 Management Version/Deactivation Impact. Identity owns both published account views and contact\_version; these are not extra User Management tables.

Profiles, reporting lines and the Department catalogues have reported implementation in the merged PR #125/#126 slices. The actions table, placement\_action\_id schema extension and core View/Edit work are reported implemented locally on feat/user-lifecycle, not pushed and not deployed. CRM-dependent execution remains NOT STARTED.

The earlier in-place rename/backfill rollout instructions are superseded by 3.5.3.0 §5 and the coordinated open 20261017120000\_baseline. Use the canonical SALES\_EXECUTIVE code and department\_id directly in that fresh baseline. Do not apply obsolete department\_code backfill or reset retained databases. Once the baseline closes, use reviewed forward migrations.
