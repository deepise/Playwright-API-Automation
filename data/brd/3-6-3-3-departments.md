---
pageId: "117211155"
title: "3.6.3.3. Departments"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-02T03:30:36.725Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117211155/3.6.3.3.+Departments"
parentId: "112295962"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.3. User Management"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.3.3. Departments

**Table of Contents**

> **Info**
>
> Create-user and Department design approved on 2026-10-17

## 1\. Entity name and purpose

`departments`. Global metadata owned by User Management; no tenant-specific employment or permissions in this table. Super Admin-managed labels and lifecycle.

## 2\. Full schema

| Property Name | Datatype | Size | PK | Auto increment | Foreign key | Unique | Nullable | Default | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| department\_id | UNIQUEIDENTIFIER | 16 bytes | Yes | No | — | Yes | No | NEWSEQUENTIALID() | Stable identity |
| department\_code | VARCHAR(40) | 40 | No | No | — | Yes | No | — | Uppercase immutable machine code |
| department\_name | NVARCHAR(100) | 100 | No | No | — | No | No | — | Editable display label |
| description | NVARCHAR(500) | 500 | No | No | — | No | Yes | — | Optional plain text |
| status | VARCHAR(10) | 10 | No | No | — | No | No | ACTIVE | ACTIVE / INACTIVE |
| created\_at | DATETIME2(3) |  | No | No | — | No | No | SYSUTCDATETIME() | UTC creation |
| created\_by | UNIQUEIDENTIFIER | 16 bytes | No | No | Identity.users | No | Yes | — | Trusted actor; NULL controlled seed |
| updated\_at | DATETIME2(3) |  | No | No | — | No | No | SYSUTCDATETIME() | Latest actual mutation |
| updated\_by | UNIQUEIDENTIFIER | 16 bytes | No | No | Identity.users | No | Yes | — | Trusted actor/system |
| row\_version | ROWVERSION | 8 bytes | No | No | — | No | No | Database-generated | Strong optimistic concurrency token |

## 3\. Example seed records

| department\_code | department\_name | status |
| --- | --- | --- |
| SALES | Sales | ACTIVE |
| HR | Human Resources | ACTIVE |
| TECHNOLOGY | Technology | ACTIVE |
| EXECUTIVE\_OFFICE | Executive Office | ACTIVE |
| BANKING\_OPERATIONS | Banking Operations | ACTIVE |
| AUDIT\_COMPLIANCE | Audit & Compliance | ACTIVE |
| PLATFORM\_SUPPORT | Platform Support | ACTIVE |

## 4\. Constraints and indexes

```sql
ALTER TABLE departments ADD CONSTRAINT UX_departments_code UNIQUE (department_code);
ALTER TABLE departments ADD CONSTRAINT CK_departments_status CHECK (status IN ('ACTIVE','INACTIVE'));
CREATE INDEX IX_departments_status_name ON departments(status,department_name,department_id);
```

Validate code as \[A-Z\]\[A-Z0-9\_\]{1,39}; reject mixed/lower case rather than create aliases. Trim names; Unicode allowed; blank names rejected. Display names need not be globally unique; identity uses UUID/code. No ordinary hard delete.

## 5\. Lifecycle and relationships

- Departments are a shared metadata catalogue owned by User Management. A department never grants permissions, tenant access or reporting authority. An authoritative role-to-department mapping controls permitted new selections.

- SALES\_HEAD, SALES\_MANAGER and SALES\_EXECUTIVE have fixed SALES placement, automatically selected and read-only. Their mapping to active SALES is invariant and cannot be removed, moved, made inactive or made non-default by catalogue management.

- Other roles can have multiple eligible departments and at most one active default. A multi-role bank user chooses one primary department from the union of departments permitted by the selected roles. Conflicting distinct Sales-position roles in one invitation remain refused.

- Existing assignments are retained after department/mapping deactivation; they are not silently moved. New invitations and activation require current eligibility. No automatic reparenting or grant changes occur.

- Super Admin catalogue administration requires a current effective explicit PLATFORM SUPER\_ADMIN assignment and the documented PLATFORM permission, checked through Authorization-owned policy; no role flag in the token is authority. Writes also require fresh Identity MFA.

- Tenant-specific employment and department membership is a separate future model. Do not put bank departments in a global Sales profile or add department\_id to Identity users. Bank invitations requiring unavailable Tenant Management still fail closed.

Profiles and role mappings reference department\_id with NO ACTION deletion. An inactive department is retained for historical display. Deactivating SALES is refused (3018); other departments may be deactivated without editing users. Re-activation never resurrects inactive mappings.

## 6\. Transaction and concurrency

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

Every actual Department or child mapping mutation advances the addressed Department row\_version atomically; effective defaults changed on another Department also advance that parent token. No-op responses do not change stamps or emit lifecycle events. All writes accept Audit in the same SQL unit of work.

## 7\. Privacy and audit

Metadata labels are not credentials; do not include user contact information. Events: DEPARTMENT\_CREATED, DEPARTMENT\_UPDATED, DEPARTMENT\_ACTIVATED, DEPARTMENT\_DEACTIVATED. Use source USER\_MANAGEMENT, established central category mapping, actor/resource/correlation and safe changes\[\]. No event per list/get/no-op.

## 8\. Seeder and tests

3.7.9. Department Data Seeder [[3.7.9. Department Data Seeder]]. Test immutable unique code, active filtering before total/page, strong ETags, deactivation/history preservation, fixed SALES invariant and concurrent uniqueness. API details: 3.5.3.3. List Departments API Specification [[3.5.3.3. List Departments API Specification]]–3.5.3.8. Deactivate Department API Specification [[3.5.3.8. Deactivate Department API Specification]].

## Parent ETag and inactive mapping maintenance

The Department rowVersion covers metadata and role mappings. Mapping changes advance updated\_at/row\_version on all affected parents. An INACTIVE non-SALES department may have its mappings edited, but cannot receive a new active default. Existing users retain their department. Deactivating the Department makes any retained default ineligible; selection must not use it.
