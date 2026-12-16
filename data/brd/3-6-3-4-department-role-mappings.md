---
pageId: "116883470"
title: "3.6.3.4. Department Role Mappings"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-02T03:30:38.107Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/116883470/3.6.3.4.+Department+Role+Mappings"
parentId: "112295962"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.3. User Management"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.3.4. Department Role Mappings

**Table of Contents**

> **Info**
>
> Create-user and Department design approved on 2026-10-17

## 1\. Entity name and purpose

`department_role_mappings`. Applicable departments/defaults for role selection. Authorization still owns role definitions and assignment authority.

## 2\. Full schema

| Property Name | Datatype | Size | PK | Auto increment | Foreign key | Unique | Nullable | Default | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| department\_role\_mapping\_id | UNIQUEIDENTIFIER | 16 bytes | Yes | No | — | Yes | No | NEWSEQUENTIALID() | Stable mapping ID |
| department\_id | UNIQUEIDENTIFIER | 16 bytes | No | No | departments.department\_id | No | No | — | Applicable department |
| role\_id | UNIQUEIDENTIFIER | 16 bytes | No | No | Authorization.roles.role\_id | No | No | — | Stable role identity; code rename preserves this FK |
| is\_default | BIT | 1 byte | No | No | — | No | No | 0 | Preferred default for this role, not permission |
| status | VARCHAR(10) | 10 | No | No | — | No | No | ACTIVE | ACTIVE / INACTIVE |
| created\_at | DATETIME2(3) |  | No | No | — | No | No | SYSUTCDATETIME() | UTC creation |
| created\_by | UNIQUEIDENTIFIER | 16 bytes | No | No | Identity.users | No | Yes | — | Trusted actor; NULL controlled seed |
| updated\_at | DATETIME2(3) |  | No | No | — | No | No | SYSUTCDATETIME() | Latest actual mutation |
| updated\_by | UNIQUEIDENTIFIER | 16 bytes | No | No | Identity.users | No | Yes | — | Trusted actor/system |
| row\_version | ROWVERSION | 8 bytes | No | No | — | No | No | Database-generated | Strong optimistic concurrency token |

## 3\. Initial records

| role\_code | department\_code | is\_default | status |
| --- | --- | --- | --- |
| SALES\_HEAD | SALES | 1 | ACTIVE |
| SALES\_MANAGER | SALES | 1 | ACTIVE |
| SALES\_EXECUTIVE | SALES | 1 | ACTIVE |
| BANK\_HR\_HEAD | HR | 1 | ACTIVE |
| BANK\_TECH\_ADMIN | TECHNOLOGY | 1 | ACTIVE |
| BANK\_BOARD\_DIRECTOR | EXECUTIVE\_OFFICE | 1 | ACTIVE |
| BANK\_REGIONAL\_MANAGER | BANKING\_OPERATIONS | 1 | ACTIVE |
| BANK\_BRANCH\_MANAGER | BANKING\_OPERATIONS | 1 | ACTIVE |
| BANK\_AUDITOR | AUDIT\_COMPLIANCE | 1 | ACTIVE |
| PLATFORM\_SUPPORT | PLATFORM\_SUPPORT | 1 | ACTIVE |

## 4\. Constraints and indexes

```sql
ALTER TABLE department_role_mappings ADD CONSTRAINT UX_department_role_pair UNIQUE (department_id,role_id);
ALTER TABLE department_role_mappings ADD CONSTRAINT CK_department_role_status CHECK (status IN ('ACTIVE','INACTIVE'));
ALTER TABLE department_role_mappings ADD CONSTRAINT CK_department_role_default CHECK (status='ACTIVE' OR is_default=0);
CREATE UNIQUE INDEX UX_department_role_one_default ON department_role_mappings(role_id) WHERE status='ACTIVE' AND is_default=1;
CREATE INDEX IX_department_role_role ON department_role_mappings(role_id,status,department_id);
```

Add explicit same-database FKs with NO ACTION; application callers validate role metadata through Authorization-owned ports, not foreign repositories. DB uniqueness protects concurrent defaults but does not replace current role/department eligibility checks.

## 5\. Selection semantics

- Departments are a shared metadata catalogue owned by User Management. A department never grants permissions, tenant access or reporting authority. An authoritative role-to-department mapping controls permitted new selections.

- SALES\_HEAD, SALES\_MANAGER and SALES\_EXECUTIVE have fixed SALES placement, automatically selected and read-only. Their mapping to active SALES is invariant and cannot be removed, moved, made inactive or made non-default by catalogue management.

- Other roles can have multiple eligible departments and at most one active default. A multi-role bank user chooses one primary department from the union of departments permitted by the selected roles. Conflicting distinct Sales-position roles in one invitation remain refused.

- Existing assignments are retained after department/mapping deactivation; they are not silently moved. New invitations and activation require current eligibility. No automatic reparenting or grant changes occur.

- Super Admin catalogue administration requires a current effective explicit PLATFORM SUPER\_ADMIN assignment and the documented PLATFORM permission, checked through Authorization-owned policy; no role flag in the token is authority. Writes also require fresh Identity MFA.

- Tenant-specific employment and department membership is a separate future model. Do not put bank departments in a global Sales profile or add department\_id to Identity users. Bank invitations requiring unavailable Tenant Management still fail closed.

A mapping is effective only when mapping, department and role are ACTIVE and current role feature policy permits use. A single eligible candidate is selected automatically. For multiple candidates, select only one unambiguous eligible default across the selected role plan; otherwise defaultDepartmentId=null and user chooses. Never infer permission from a mapping.

## 6\. Management and history

PUT Department Role Mappings is full replacement of the addressed department’s active set. Omitted active mappings become INACTIVE/is\_default=0; matching inactive pairs reactivate in place. No hard delete. Setting a new default atomically clears the prior role default, touches both parent department stamps and emits bounded mapping events. A default never automatically migrates existing users. Fixed Sales pairings cannot change.

## 7\. Transactions, locks and audit

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

Before writes resolve relevant roles/default-parent IDs; under the catalogue gate re-read them and all impacted parents. Use stable UUID order for row updates. Audit events DEPARTMENT\_ROLE\_MAPPING\_CREATED/UPDATED/ACTIVATED/DEACTIVATED and DEPARTMENT\_ROLE\_DEFAULT\_CHANGED commit with the write, without unbounded ID arrays.

## 8\. Tests and ownership

One pair, at most one active default per role, inactive implies non-default, no access grants, multi-role union, ambiguous defaults, fixed Sales invariants, role rename preserves IDs, no resurrection of inactive department via seeding. 3.7.10. Department Role Mapping Data Seeder [[3.7.10. Department Role Mapping Data Seeder]] and 3.5.3.9. List Department Role Mappings API Specification [[3.5.3.9. List Department Role Mappings API Specification]]/3.5.3.10. Replace Department Role Mappings API Specification [[3.5.3.10. Replace Department Role Mappings API Specification]] define the write surface.

## Final defaults, bulk replacement and Audit contract

On an INACTIVE department mappings may be maintained, but setting any is\_default=true returns409/3018. Resolver ignores defaults whose department or mapping is inactive. Non-Sales roles may map to SALES; fixed Sales roles remain exclusively active/default on SALES. Bulk PUT emits one DEPARTMENT\_ROLE\_MAPPING\_UPDATED plus one DEPARTMENT\_ROLE\_DEFAULT\_CHANGED per changed role, no duplicate pair-level events for the same replacement. Both affected parent stamps advance. See3.5.3.10.
