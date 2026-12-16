---
pageId: "117211172"
title: "3.7.9. Department Data Seeder"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-11-02T03:31:32.780Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117211172/3.7.9.+Department+Data+Seeder"
parentId: "97583105"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.9. Department Data Seeder

**Table of Contents**

> **Info**
>
> Create-user and Department design approved on 2026-10-17

## 1\. Records and owner

User Management owns seven initial Department metadata records. This page is approved design; implementation NOT STARTED.

| department\_code | department\_name | initial status |
| --- | --- | --- |
| SALES | Sales | ACTIVE |
| HR | Human Resources | ACTIVE |
| TECHNOLOGY | Technology | ACTIVE |
| EXECUTIVE\_OFFICE | Executive Office | ACTIVE |
| BANKING\_OPERATIONS | Banking Operations | ACTIVE |
| AUDIT\_COMPLIANCE | Audit & Compliance | ACTIVE |
| PLATFORM\_SUPPORT | Platform Support | ACTIVE |

## 2\. Insert and rerun policy

Stable lookup department\_code. Insert missing rows with stable generated ID, description NULL, ACTIVE, system/null actor. Preserve existing name, description and operational status on every ordinary rerun, because Super Admin manages them. Validate stable code and fixed SALES availability; stop/report conflicts instead of resetting them. Never delete/recreate or change IDs.

## 3\. Ordering and examples

```text
migrate role code in place and metadata schema
seed Authorization roles and permissions
seed departments (7 missing inserts maximum)
seed department role mappings (10 initial pairs)
run compatible Super Admin bootstrap
```

```json
[
  {
    "departmentCode": "SALES",
    "departmentName": "Sales",
    "status": "ACTIVE"
  },
  {
    "departmentCode": "HR",
    "departmentName": "Human Resources",
    "status": "ACTIVE"
  },
  {
    "departmentCode": "TECHNOLOGY",
    "departmentName": "Technology",
    "status": "ACTIVE"
  },
  {
    "departmentCode": "EXECUTIVE_OFFICE",
    "departmentName": "Executive Office",
    "status": "ACTIVE"
  },
  {
    "departmentCode": "BANKING_OPERATIONS",
    "departmentName": "Banking Operations",
    "status": "ACTIVE"
  },
  {
    "departmentCode": "AUDIT_COMPLIANCE",
    "departmentName": "Audit & Compliance",
    "status": "ACTIVE"
  },
  {
    "departmentCode": "PLATFORM_SUPPORT",
    "departmentName": "Platform Support",
    "status": "ACTIVE"
  }
]
```

## 4\. Concurrency and backfill

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

- Rename the existing system role in place: SALES\_REPRESENTATIVE → SALES\_EXECUTIVE and display name Sales Executive, preserving role\_id, assignments, scope references, mapping/rule IDs, lifecycle, provenance and permission\_version. Migrate User Management position values and SQL CHECK constraints in the same reviewed rollout.

- Preflight refuses duplicate legacy/new roles, ambiguous existing codes, unsupported profile departments or non-Sales records with no approved backfill. Do not insert a second role and move assignments or let seeders recreate the legacy role.

- Update source enums, validators, DTO/Swagger examples, seed catalogue references, tests, comments, repository Markdown, FE role-code references and current Confluence guidance. Historical immutable Audit documents and historical event snapshots retain event-time values.

- Create departments and mappings with stable UUIDs. Backfill internal Sales profiles to SALES.department\_id. Root PLATFORM\_ADMIN remains NULL. Existing unrelated optional employee fields remain unchanged. Unknown non-Sales employment requires explicit mapping, not a default guessed from roles.

- Add department\_id to user\_business\_profiles, validate FK/backfill and constraints, switch owning ports/queries, then retire department\_code. Identity users retain nullable phone storage for historical/bootstrap compatibility; required phone is a new invitation-workflow validation rule, not a blanket NOT NULL migration.

- Use a coordinated deployment/maintenance window or an explicitly tested expand/contract release: do not allow mixed legacy/new role writers. Invalidate affected role/metadata caches before serving the new contract. No normal user mutation API changes a system role code.

- Only after migrations and the role rename: seed permissions/roles, departments, role mappings, bootstrap. Ordinary seed reruns insert missing records but preserve operational statuses and administrator-managed department names/defaults/mappings. Fixed Sales relationships are verified; conflicts stop safely.

## 5\. Tests and logs

Idempotent rerun; edited label/status retained; stable IDs; duplicate legacy/new role collision stops; bootstrap root NULL; no fabricated phones; all Sales profiles backfilled. Log counts/codes only. Counts are initial seed catalogue counts, not limits on administrator-created departments.
