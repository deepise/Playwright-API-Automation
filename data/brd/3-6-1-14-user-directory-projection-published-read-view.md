---
pageId: "117211369"
title: "3.6.1.14. User Directory Projection (Published Read View)"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-17T18:54:29.706Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117211369/3.6.1.14.+User+Directory+Projection+Published+Read+View"
parentId: "61931521"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.1. Identity & Authentication"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.1.14. User Directory Projection (Published Read View)

**Table of Contents**

> **Info**
>
> Approved design on 2026-10-17

## 1\. Name, type and ownership

identity\_user\_directory\_projection is a read-only SQL VIEW owned and migrated by Identity. It is a published business-contact/lifecycle projection, not an HTTP API or a writable shared table. Its controlled shared-database use is an explicit module-boundary exception, documented alongside ADR-0006 during implementation. Exporting a view name does not eliminate SQL coupling.

## 2\. Purpose and consumers

Allow User Management to apply name/email search, account-status filters, joining-date derivation, counts and pagination in one statement over its own profile/reporting data, before rows are selected. Avoid cross-module repository access, unbounded ID lists and filtering after pagination. This does not expand the older identity\_user\_account\_eligibility security projection.

## 3\. Published columns

| Column | Source/type | Nullability / contract |
| --- | --- | --- |
| user\_id | Identity.users UNIQUEIDENTIFIER | Non-null; unique logical key, no new identity |
| first\_name / last\_name | Inherited Identity NVARCHAR bounds | Non-null; original name components |
| middle\_name | Inherited Identity NVARCHAR bound | Nullable |
| email | Inherited Identity email type | Non-null; contact/login address; no normalized-email internals |
| country\_code / mobile\_number | Inherited Identity phone types | Nullable for bootstrap/legacy; new invite requires phone |
| status | Identity VARCHAR(30) | Canonical account enum, no PENDING alias |
| activated\_at | DATETIME2(3) | Nullable; first platform activation instant in UTC |

## 4\. SQL definition

```sql
CREATE VIEW dbo.identity_user_directory_projection AS
SELECT user_id,first_name,middle_name,last_name,email,country_code,
       mobile_number,status,activated_at
FROM dbo.users;
-- No credentials, MFA proof, tokens, lockout counters, devices or session tables.
-- Inherits source data types/nullability; no copied state or extra persisted status.
```

## 5\. Security and boundary contract

Only trusted owning-module query adapters/application database identity can consume the view; it has no end-user database access. Authorization and User Management cohort predicates are mandatory before any contact rows/counts leave the application. A SQL view is not a row-level authorization boundary. No SELECT\* consumers or foreign table writes. New columns require owner review; retain old exported columns compatibly. Roles and privileges do not come from this view.

## 6\. Joining date and profile pictures

dateOfJoining means platform joining date, not employment date. Source of truth is Identity.users.activated\_at at the FIRST successful activation. Set it once and preserve it through subsequent login, reactivation, role changes, reinvitation and profile edits. Return joinedAt as ISO-8601 UTC timestamp and dateOfJoining as its UTC calendar YYYY-MM-DD; pending/unactivated users return null. Do not use invite-created time or request a joining date in Add User. Retire the former independent user\_business\_profiles.date\_of\_joining from the reset baseline; retained databases need a reviewed forward migration. Root bootstrap supplies its genuine activation instant; if legacy provenance is unknown, leave null rather than invent a date.

Profile photos are self-managed through a future profile workflow, not an Add User input. Initial release returns avatar:null and the frontend renders initials from displayName; no uploaded-photo support or storage entity is claimed. Contract shape is avatar:{url:string,updatedAt:string}|null for later owning-profile integration; do not accept arbitrary external URLs or return expired access links. Photo upload/security/Blob lifecycle needs its own future specification.

## 7\. Migration, consistency and failure

Create after Identity users exists; deploy before dependent User Management read adapters. Schema drift/missing view/dependency failure returns503/3010 at directory routes; an existing business profile with no matching Identity row is integrity failure500/0000, detected across the authorized population before filters/count/paging. Use LEFT JOIN plus integrity count/anchor, not an inner join that hides orphans. Do not query unused, unauthorized populations just to disclose gaps. No special SNAPSHOT setting is required. No NOLOCK/READ UNCOMMITTED. Removing the view is a dependency-breaking operation requiring coordinated rollback.

## 8\. Example and developer acceptance

```json
{
  "user_id": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
  "first_name": "Asha",
  "middle_name": null,
  "last_name": "Mehta",
  "email": "asha@example.invalid",
  "country_code": "+91",
  "mobile_number": "9876543210",
  "status": "ACTIVE",
  "activated_at": "2026-10-17T10:00:00.000Z"
}
```

Test exported column names/types, unique user key, no prohibited columns, source updates reflected immediately, same statement/transaction propagation, pre-pagination filtering, orphan detection even on empty pages and first-activation immutability. View creation and read isolation tests use real SQL. Publication does not apply a migration.

## Related published feature contracts

3.5.3.0 §12 approved decisions [[3.5.3.0. Create User and Department Contract Decisions]]; 3.5.3.1 List Users [[3.5.3.1. List Users API Specification]]; 3.6.1.14 Identity directory view; 3.6.3.5 Directory/Team read model [[3.6.3.5. User Directory and Team Read Model]]; 3.4.12.1 Sales CRM workload port [[3.4.12.1. Sales Workload Query Contract for My Team]].

## Migration and write-once implementation clarification

Migration ownership: one designated owner edits the explicitly open consolidated fresh baseline for the role rename, employee code, profile date retirement and Identity view. Prerequisite invitation/Department changes integrate first; no competing baseline edits. A frozen/applied baseline for retained data requires forward migration; no unapproved reset. Identity activated\_at is write-once: the owning repository rejects clearing/replacing a non-null value and atomically sets the first value alongside the permitted activation transition. Service checks and real-SQL retry/concurrency tests also apply; no DB trigger is required. Preserve the genuine bootstrap first-activation instant; never invent legacy provenance.

The ADR-0006 implementation addendum must explicitly supersede the earlier statement that the account-eligibility view is the first and only published view. Keep the original eligibility projection intact; this is a second separate contact/lifecycle read contract. No repository ADR was modified by Confluence publication.
