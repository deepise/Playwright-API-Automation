---
pageId: "112623618"
title: "3.3.4. User Management Constants & Configuration"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-02T03:30:36.788Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/112623618/3.3.4.+User+Management+Constants+Configuration"
parentId: "68845569"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.3. Configuration"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.4. User Management Constants & Configuration

**Table of Contents**

> **Info**
>
> Create-user and Department design approved on 2026-10-17

## 1\. Purpose and source precedence

User Management metadata, profiles and reporting. The dated decisions 3.5.3.0. Create User and Department Contract Decisions [[3.5.3.0. Create User and Department Contract Decisions]] supersede old department-enum and role-label guidance. Existing code constants, directory configuration, errors3010–3012 and Audit mappings are retained in the child pages, not removed from the contract.

## 2\. Documentation index

| Page | Contents |
| --- | --- |
| 3.3.4.1. User Management Code Constants [[3.3.4.1. User Management Code Constants]] | Stable vocabulary, existing/new errors, actor and fixed Sales policy, Audit event catalogue |
| 3.3.4.2. User Management Non-Secret Configuration [[3.3.4.2. User Management Non-Secret Configuration]] | Local/Dev/QA/UAT/Prod defaults and startup validation |
| 3.3.4.3. User Management Secret Configuration [[3.3.4.3. User Management Secret Configuration]] | No new module-specific secrets; owning infrastructure dependencies |

## 3\. Effective design

- Departments are a shared metadata catalogue owned by User Management. A department never grants permissions, tenant access or reporting authority. An authoritative role-to-department mapping controls permitted new selections.

- SALES\_HEAD, SALES\_MANAGER and SALES\_EXECUTIVE have fixed SALES placement, automatically selected and read-only. Their mapping to active SALES is invariant and cannot be removed, moved, made inactive or made non-default by catalogue management.

- Other roles can have multiple eligible departments and at most one active default. A multi-role bank user chooses one primary department from the union of departments permitted by the selected roles. Conflicting distinct Sales-position roles in one invitation remain refused.

- Existing assignments are retained after department/mapping deactivation; they are not silently moved. New invitations and activation require current eligibility. No automatic reparenting or grant changes occur.

- Super Admin catalogue administration requires a current effective explicit PLATFORM SUPER\_ADMIN assignment and the documented PLATFORM permission, checked through Authorization-owned policy; no role flag in the token is authority. Writes also require fresh Identity MFA.

- Tenant-specific employment and department membership is a separate future model. Do not put bank departments in a global Sales profile or add department\_id to Identity users. Bank invitations requiring unavailable Tenant Management still fail closed.

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.
