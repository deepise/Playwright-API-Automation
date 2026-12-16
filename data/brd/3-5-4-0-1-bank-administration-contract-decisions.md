---
pageId: "154107905"
title: "3.5.4.0.1. Bank Administration Contract Decisions"
spaceKey: "MIDAS"
version: 13
lastModified: "2026-12-05T18:52:53.731Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/154107905/3.5.4.0.1.+Bank+Administration+Contract+Decisions"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.0.1. Bank Administration Contract Decisions

**Approved design — 2026-11-23 (PO); amended 2026-11-30 (PO, section 7).** 3.5.4.14 to 3.5.4.18 are implemented and tested locally on feat/bank-admin-hr (not deployed); 3.5.4.19 and 3.5.4.20 are not implemented. Publication is not code, migration, seed, CI or deployment evidence. Where section 7 differs from sections 2 and 6, section 7 wins. Error 4215 was allocated on 2026-11-30 after a repository-wide collision check.

## 1\. Scope

The HR Admin module of the banking workspace: Bank Information, Fact Sheet, Regions and Branches (Tenant Management, 3.5.4.10 to 3.5.4.20) and the bank user-management APIs owned by Identity (3.5.1.32 to 3.5.1.34), User Management (3.5.3.24 to 3.5.3.27) and Authorization (3.5.2.30 and 3.5.2.31). Source: docs/decisions/2026-11-23-bank-hr-admin-module.md, ADR-0070, data model 3.6.4.7. There is no new module: each API lives in the module that owns its logic.

## 2\. Decisions

| # | Decision |
| --- | --- |
| BA1 | **Route shape.** Tenant-owned routes are `/api/v1/tenants/{tenantId}/...`; `tenantId` is a strict UUID. A bank user's tenantId must equal the bank in their own TENANT-scoped assignments; any other tenantId is 403/2008 (existence is never disclosed). A Super Admin names any bank; an unknown id is 404/4001. |
| BA2 | **Tenant gate.** The bank must be ACTIVE (TENANT\_OPERATIONAL\_STATUS\_PORT.statusesOf): PROSPECT or INACTIVE is 403/4002 (the existing Tenant Resolver code). Tenant-owned data (fact sheet, regions, branches) additionally needs tenant\_schemas.status = READY (3.6.4.7.1), else 503/4200. Bank Information reads and updates live in the shared schema and need only ACTIVE. **Outage codes (PO ruling, D6):** Authorization-owned decisions (the access PUT 3.5.2.30, the bulk role changes 3.5.2.31 and the access-plan and hierarchy step inside invitations 3.5.1.32 and 3.5.1.34) fail with 503/2020 when Authorization is unavailable; tenant org-structure routes whose tenant-schema read fails answer 503/4205. |
| BA3 | **Permissions.** New: BANK\_PROFILE.READ, BANK\_PROFILE.UPDATE, BANK\_FACT\_SHEET.READ, BANK\_FACT\_SHEET.UPDATE, BANK\_ORG\_STRUCTURE.READ, BANK\_ORG\_STRUCTURE.MANAGE (create, update, deactivate, import). Grants: BANK\_HR\_HEAD all six; BANK\_TECH\_ADMIN and BANK\_BOARD\_DIRECTOR the three READ permissions; Super Admin all six (PLATFORM scope). All are checked at the TENANT scope of the requested bank, current Authorization being authoritative (unavailable is 503/2020). Seeds are extended on 3.7.13. Bank Administration Permission Seed Extension [[3.7.13. Bank Administration Permission Seed Extension]] (6 permissions, 18 role-permission rows; approved design, not implemented) before implementation. Bank user APIs reuse USER.INVITE, USER.READ, USER.UPDATE, USER.DEACTIVATE and the role-assignment permissions with the existing delegation rules (SAME\_TENANT). |
| BA4 | **Fresh MFA** (2009 when missing) is required for: import apply, bulk invitation submit, bulk role changes, single bank invitation (as USER.INVITE already demands), and a region or branch deactivation that really changes the unit from ACTIVE to INACTIVE (a repeat on an INACTIVE unit is an exact no-op with no MFA prompt, PO 2026-11-30). Other mutations (rename, edits, moves, reactivation) and all reads do not require it. |
| BA5 | **Concurrency.** Updates use strong quoted opaque ETags and required If-Match: `bp1.` bank profile (tenants.row\_version and the tier rule), `fs1.` fact sheet, `rg1.` region, `br1.` branch, `ba1.` bank user access (the access PUT, 3.5.2.30); SHA-256 over canonical ids and versions, base64url, as in 3.5.4.0. Missing precondition 428/4201; malformed, weak, wildcard or repeated 400/0001; stale 412/4202 (the access PUT uses 4201/4202, not the um1. ETag or 2025/2014). Update Bank Details and Update Fact Sheet take If-Match only and no Idempotency-Key. |
| BA6 | **Idempotency.** Idempotency-Key (1-100 ASCII letters, digits, . \_ : -) is required on create region, create branch, import apply, single bank invitation, bulk invitation submit and bulk role changes. It is not accepted on Update Bank Details or Update Fact Sheet (If-Match only). Receipts for the tenant-schema writes (create region, create branch, import apply) live in the idempotency\_receipts table of the tenant schema (3.6.4.7.7), written in the same transaction as the data on the tenant client, and expire after 24 hours. Receipts for the shared-schema writes (single bank invitation, bulk invitation submit, bulk role changes) live in the existing shared SQL replay ledger for 24 hours (max 168). A receipt is keyed by actor, operation and Idempotency-Key; the target id or tenant is part of the request fingerprint, not of the key. The same key with the same fingerprint replays the stored safe response; the same key with a different fingerprint is 409/4203. Receipts hold only the safe response (no names, emails or phone numbers). |
| BA7 | **Rate limits.** Module SQL counters: reads 120/IP and 60/user, mutations 60/IP and 20/user per 60 seconds, separate per-route buckets; import validate and apply and bulk invitation routes 10/user per 60 seconds. The per-IP mutation bucket of 60 requests per 60 seconds also applies to Validate Import (3.5.4.19) and Apply Import (3.5.4.20), in addition to the 10 per user. Limiter failure is never an allow: it is 503/4205 on tenant routes (tenant-schema or limiter failure), and 503/2020 where the limiter sits in front of an Authorization operation (3.5.2.30 and 3.5.2.31). 429/4204 carries Retry-After. |
| BA8 | **Payload bounds.** JSON bodies 32 KiB, except import/validate, import/apply, validate-bulk and bulk invitation: 1 MiB and at most 500 rows (2,000 for the regions and branches import). Query deadline 10 seconds. |
| BA9 | **Cross-schema consistency.** No distributed transaction (ADR-0070). Region and branch changes and assignment-scope writes take the Exclusive application lock tenants:org-structure:<tenantId>; the lock is always taken by Send Bank User Invitation (3.5.1.32), Send Bulk Bank User Invitations (3.5.1.34) and Update Bank User Access (3.5.2.30), even when the plan holds only TENANT scopes. Its place in the 3.3.1.3 order is rank 4, immediately after tenants:lifecycle:<tenantId> (rank 3) and before the Authorization role and assignment locks (confirmed by the PO 2026-11-24 and recorded on page 126812163; code changes at build). Data written in a tenant schema and its audit row are committed in one transaction on the tenant client: the audit row goes to the audit\_outbox table of the same tenant schema (3.6.4.7.6), not to the shared audit outbox. A batched drainer over all READY schemas forwards those rows to the shared audit pipeline and deletes them after a successful send, keeping dead-lettered rows (statuses PENDING and DEAD\_LETTER only, no SENT; dead letters follow the shared outbox retention rule). |
| BA10 | **Soft lifecycle.** Regions and branches are never deleted; they are deactivated and reactivated. A branch is deactivated only while no active user is assigned to that branch itself (409/4208); Regional Managers of its region do not block. A region is deactivated only while it has no ACTIVE branches (409/4214, checked first) and no active user assigned to it (409/4208). Pending invitees do not block. Reads return assignedUserCount so the UI can warn before the call. The 4208 response data lists the affected users as display name and role only (no user ids), at most 50, with the total count: `{"code":4208,"message":"Region or branch still has assigned users","data":{"totalAffected":3,"users":[{"displayName":"Asha Kulkarni","role":"Branch Manager"},{"displayName":"R. Menon","role":"Regional Manager"}],"truncated":false}}`; truncated is true when totalAffected exceeds 50. Reactivating a region does not reactivate its branches. |
| BA11 | **Invitation routes.** Three routes: 3.5.1.16 POST /identity/invitations (internal, unchanged, still 503/1056 for bank roles); 3.5.11.31 Invite HR Admin [[3.5.11.31. Invite HR Admin API Specification]] (thin façade over the shared bank-invitation service, role fixed to BANK\_HR\_HEAD); 3.5.1.32 new bank invitation for all six bank roles by a bank HR Head or a Super Admin. Bank invitations take firstName, lastName and a required phone (countryCode, mobileNumber); no department, employee code or reporting line. The bank invitation routes answer 201. |
| BA12 | **Scope per role assignment.** TENANT scope for BANK\_HR\_HEAD, BANK\_TECH\_ADMIN, BANK\_BOARD\_DIRECTOR and BANK\_AUDITOR; one REGION scope per region for BANK\_REGIONAL\_MANAGER; one BRANCH scope per branch for BANK\_BRANCH\_MANAGER. At most 20 scopes per role assignment. Region and branch ids point into the tenant schema with no SQL foreign key; the tenant hierarchy port validates them on write and read. |
| BA13 | **User status (PO ruling, D4).** A bank user's status is one of three groups: ACTIVE, PENDING, DELETED; subStatus carries the exact stored value. Group ACTIVE: subStatus ACTIVE, LOCKED or SUSPENDED (a locked or suspended user stays in group ACTIVE). Group PENDING: subStatus PENDING, EXPIRED or DELIVERY\_FAILED. Group DELETED: subStatus DEACTIVATED or INACTIVE. DELETED means deactivated (3.5.3 deactivate) and is restored by reactivate. The list and read specs (3.5.3.24 to 3.5.3.27), their status filter and the KPI definitions (total, active, pending, deleted) use these groups. |
| BA14 | **Bulk invitation.** validate-bulk is stateless and writes nothing; bulk submit re-validates the same rows and creates every invitation in one transaction or none; maximum 500 rows. The CSV role column holds the role display name, mapped to the system role (the role code is also tolerated). Region and branch columns reference codes; a name is accepted only when it matches exactly one ACTIVE row. **PO ruling, D5:** the command deadline is 90 seconds; the shared invitation budget counts ONE unit per bulk request (not per row). The 500-row cap stays; estimated cost is about 100 to 200 ms per row on Azure SQL Basic, so throughput must be measured on the gate database and, if 500 rows exceed 90 seconds, the row cap is lowered (the deadline is not extended). |
| BA15 | **Regions and branches import (amended 2026-11-30: append-only).** The import only creates regions and branches. It never updates, moves, deactivates or reactivates anything, so it has no blocking-user check and returns neither 4208 nor 4214. A row identical to what already exists is skipped; a new row is added; a row that exists but differs, or that names an INACTIVE code, is a row error ("reactivate it"); any error rejects the whole file and nothing is written. A row with all four branch columns blank adds just the region; partly blank is a row error. The bank's ACTIVE branches after the import may not exceed its tier maximum (4215, checked on the whole file). validate (3.5.4.19) returns the findings and counts inside HTTP 200; apply (3.5.4.20) re-validates under the lock and applies all or nothing. Supersedes the 2026-11-23 upsert and inactivate-missing rule. |
| BA16 | **Bank Information.** HR Admin may edit every field of tenants (3.6.4.1) except bankType (organisation type), tier, tenantCode and (from 2026-11-30) branchCount. The registration number is editable and reuses 4012/4102 as Edit Client Details; organisation type and tier are not editable. **Amended 2026-11-30:** No. of Branches is read-only and shows the number of ACTIVE branches; the bank's tier is fixed at onboarding and HR cannot change it by adding branches (supersedes the branchCount recomputation of 2026-11-23 and the declared-count notice). **PO ruling, D9:** street\_address, district, pin\_code and core\_banking\_solution\_id are optional (nullable in the Prisma schema and the baseline migration; tenant creation stores null); a blank value clears the field, and pin\_code must still be 6 digits not starting with 0 when present. |
| BA17 | **List pagination.** List Regions and Branches (3.5.4.14) defaults to status ACTIVE and is paginated with limit and an opaque cursor (default limit 50, maximum 200). The page unit is the region, with its branches nested. A total cap of 2,000 rows, counting region rows and branch rows together, is scanned and returned across pages; nextCursor is null on the last page and at the cap. The response carries a boolean capReached, true when the 2,000-row cap stopped the page chain. The cursor is bound to the bank, the status filter and the search text. |

## 3\. Error allocation

Reused: 0000, 0001, 0003, 1020, 1043, 1073, 2008, 2009, 2020, 4001, 4002. New Tenant Management codes (band 4000-4999, outside 4100-4199):

| appCode | HTTP | Exact message |
| --- | --- | --- |
| 4200 | 503 | Bank workspace is not ready |
| 4201 | 428 | Required bank administration request precondition is missing |
| 4202 | 412 | Bank administration state changed; refresh and retry |
| 4203 | 409 | Bank administration idempotency key conflicts with an earlier request |
| 4204 | 429 | Bank administration rate limit exceeded |
| 4205 | 503 | Bank administration temporarily unavailable |
| 4206 | 409 | Region code or name already exists |
| 4207 | 409 | Branch code or name already exists |
| 4208 | 409 | Region or branch still has assigned users |
| 4209 | 409 | Import cannot be applied; validate the file and resolve its problems |
| 4210 | 409 | Region is inactive |
| 4211 | 404 | Region not found |
| 4212 | 404 | Branch not found |
| 4213 | 422 | Branch count would change the tier to a scheme that is not active |
| 4214 | 409 | Region still has active branches |
| 4215 | 409 | Branch limit for the bank's tier reached (data: {limit, current}; allocated 2026-11-30) |

Reserved blocks, assigned on each spec page with a collision check: Identity 1093-1110, Authorization 2027-2040, User Management 3032-3045. A business permission denial is 403, temporary dependencies 503; resource existence is not disclosed before entry authority. Every returned code is a Swagger appCode enum with one example per status and code.

## 4\. Audit events (resource types TENANT unless stated)

BANK\_PROFILE\_UPDATED, FACT\_SHEET\_UPDATED, REGION\_CREATED, REGION\_UPDATED, REGION\_DEACTIVATED, REGION\_REACTIVATED, BRANCH\_CREATED, BRANCH\_UPDATED, BRANCH\_DEACTIVATED, BRANCH\_REACTIVATED, REGIONS\_BRANCHES\_IMPORTED, TENANT\_SCHEMA\_PROVISIONING\_FAILED (emitted when the lifecycle hook that calls the provisioner is built; successful provisioning has no business audit event and is observable through logs and the tenants.schema.provisioning counter only, PO ruling 2026-11-24). Events carry ids, codes, field names, counts and versions only; no names, emails, phones, addresses of people or free text. Events for tenant-schema writes (fact sheet, regions, branches, import) are written to the tenant schema's own audit\_outbox in the same transaction as the data (3.6.4.7.6) and forwarded to the shared audit pipeline by a batched drainer over all READY schemas, which deletes each row after a successful send and keeps dead-lettered rows (statuses PENDING and DEAD\_LETTER only; dead letters follow the shared outbox retention rule); shared-schema events (for example BANK\_PROFILE\_UPDATED) use the shared outbox.

## 5\. Specification pages

3.5.4.10 Get Bank Details, 3.5.4.11 Update Bank Details, 3.5.4.12 Get Fact Sheet, 3.5.4.13 Update Fact Sheet, 3.5.4.14 List Regions and Branches, 3.5.4.15 Create Region, 3.5.4.16 Update Region, 3.5.4.17 Create Branch, 3.5.4.18 Update Branch, 3.5.4.19 Validate Regions and Branches Import, 3.5.4.20 Apply Regions and Branches Import; 3.5.1.32 Send Bank User Invitation, 3.5.1.33 Validate Bulk Bank User Invitations, 3.5.1.34 Send Bulk Bank User Invitations; 3.5.3.24 List Bank Users, 3.5.3.25 Get Bank Users Summary, 3.5.3.26 Get Bank Users Filter Options, 3.5.3.27 Get Bank User; 3.5.2.30 Update Bank User Access, 3.5.2.31 Change Roles for Many Bank Users. Reused built APIs: 3.5.1.17 Resend, the 3.5.3 deactivate and reactivate routes and 3.5.2 me/assignable-roles.

## 6\. PO rulings of 2026-11-24 (specification review)

1. **4214 on import (BA10, BA15) — superseded 2026-11-30.** The import is now append-only (BA15) and returns no 4214. 4214 remains on Update Region (3.5.4.16) only: deactivating a region that still has ACTIVE branches, checked before 4208. Region-only rows stay allowed.

2. **Idempotency-Key (BA6).** A missing or malformed Idempotency-Key is 400/0001 on every route that requires it (3.5.4.15, 3.5.4.17, 3.5.4.20, 3.5.1.32, 3.5.1.34 and any other). 4201 is for a missing If-Match only.

3. **Update Bank Details (BA16, 3.5.4.11).** An empty body is 400/0001 (O3). When the tier does not change, no tier rule id is recorded and the stored one is left untouched (O5).

4. **Outage code on tenant routes (BA2, BA7).** The 4205 versus 2020 open items on 3.5.4.16 and 3.5.4.18 are settled: tenant routes answer 4205.

## 7\. PO rulings of 2026-11-30 (updated Regions and Branches design)

1. **Append-only import (BA15).** See BA15. Re-uploading the same file is accepted once: identical existing rows are skipped. A single create of an existing code is 409/4206 (region) or 409/4207 (branch), never skipped.

2. **Deactivate and reactivate only.** Nothing is deleted. The UI shows Deactivate, a Show inactive filter and Reactivate.

3. **Branch move.** A branch can move to another ACTIVE region (Update Branch regionId; a move together with a status change is 400/0001). The shared BRANCH scope rows follow the branch through the in-process contract BRANCH\_REGION\_REALIGNMENT\_PORT owned by Authorization: the old region's Regional Manager loses the branch, the new region's gains it, a Branch Manager keeps it. The response reports how many Regional Managers lose and gain reach (counts only).

4. **Tier limit (4215).** The bank's ACTIVE branches may not exceed max\_branches of its frozen tier rule (no maximum means no limit; a bank without a tier rule is a data fault, never unlimited). Checked on Create Branch, on reactivating a branch and on Apply Import (whole file), under the org-structure lock. 409 with data {limit, current}.

5. **Defaults.** Names are unique case-insensitively under the database collation; codes are trimmed and upper-cased ^\[A-Z0-9\_-\]{1,30}$; pincode is six digits, first digit 1-9; reactivating a region does not reactivate its branches; reactivating or moving a branch under an INACTIVE region is 409/4210.

6. **Implementation notes.** If-Match presence and syntax (428 / 400) and the body are checked before entry authority; a rename together with a status change emits both events; the tenant row change and the shared scope realignment are two transactions (ADR-0070), the realignment runs before commit and is idempotent. Source: docs/decisions/2026-11-30-regions-branches-rulings.md.

# 8\. Amendment 2026-12-01 (PO): Bank Details and Fact Sheet

3.5.4.10 to 3.5.4.13 are implemented and tested locally on feat/bank-admin-hr (not deployed). Where this section differs from section 1 to 7 or from the API pages' original text, this section wins.

1. **H1 (G7 applied).** No. of Branches is read-only on Bank Details and equals the number of ACTIVE branches uploaded (null while the bank's workspace is not READY). Update Bank Details no longer accepts branchCount (400/0001), never recomputes the tier, and error **4213 is not used**. BA16 and ruling R2 (the declared count and the tier recompute) are superseded for the bank's own HR Admin. tenants.branch\_count stays as the onboarding figure and is not shown or edited there.

2. **H2.** tierScheme stays in the Get and Update responses for information only.

3. **H3.** The tier changes only through Sales (Edit Client Details, 3.5.11.33).

4. **H4. Audit.** New events **BANK\_PROFILE\_UPDATED** (shared audit pipeline, same SQL transaction as the tenants row change) and **FACT\_SHEET\_UPDATED** (the bank's own tenant audit\_outbox). Each carries the bank id, the changed field names (a PIN is named postalCode) and the new version only, never a value. The Sales-side BANK\_UPDATED is not emitted by these routes.

5. **H5.** The editable flags follow the caller's current BANK\_PROFILE.UPDATE grant (advisory); Get Fact Sheet returns updatedAt and updatedBy to every caller holding BANK\_FACT\_SHEET.READ.

6. Both Bank Details routes need the bank ACTIVE but not a READY workspace (no 4200). A registration number held by any other bank row is 409/4102 (including a PROSPECT row whose number Sales has not yet freed).
