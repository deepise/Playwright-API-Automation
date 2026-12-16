---
pageId: "117899494"
title: "3.6.11.2. Prospect Primary Contacts"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-31T21:03:34.876Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117899494/3.6.11.2.+Prospect+Primary+Contacts"
parentId: "117866706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.11. Sales CRM Data Model"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.11.2. Prospect Primary Contacts

**Approved design —** 2026-10-18

## 1\. Entity name, owner and purpose

`sales_prospect_contacts` — 3.6.11.2. The table holds a prospect's mandatory PRIMARY contact and its optional SECONDARY contact (the page title keeps "Primary Contacts" so existing links and references stay stable; read the entity as "Prospect Contacts"). Storage: shared platform SQL schema, accessed only through the owning module's contracts. This slice is implemented locally; the status index records evidence and remaining gates.

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| contact\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Contact identity |
| prospect\_id | UNIQUEIDENTIFIER | NOT NULL FK sales\_prospects; UNIQUE together with contact\_kind (UX\_sales\_prospect\_contacts\_prospect\_kind) | The prospect; at most one PRIMARY and at most one SECONDARY contact |
| contact\_kind | VARCHAR(10) | NOT NULL DEFAULT 'PRIMARY'; CHECK (contact\_kind IN ('PRIMARY','SECONDARY')) CK\_sales\_prospect\_contacts\_kind | Which contact of the prospect the row is. Rows that existed before the migration are PRIMARY. |
| contact\_name | NVARCHAR(200) | NOT NULL | Free-form contact name (primary or secondary); not Identity name DTO |
| designation | NVARCHAR(100) | NULL | Optional designation |
| email | NVARCHAR(320) | NOT NULL | Normalized syntax-valid contact email; not globally unique |
| country\_code | VARCHAR(8) | NOT NULL | Existing normalized phone country calling code |
| mobile\_number | VARCHAR(20) | NOT NULL | Existing canonical national number |
| created\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| updated\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| row\_version | ROWVERSION | Nullable declaration where required by the existing Prisma/SQL Server mapping; server-generated | Subject version input |

## 3\. Constraints, indexes and lifecycle

Existing shared possible-number normalization, canonical E.164 length <=15 digits; require countryCode/mobileNumber pair. No invented +91 when caller omits a required country code.

No Identity account, role, MFA challenge, verified contact or email is created/sent to this contact by prospect submission. Do not label this person Authorised Contact without a separately verified business process.

Read only inside authorized prospect/approval projection. Resubmission can update this row only after withdrawal/rejection and increments the subject revision; pending frozen.

**Secondary contact (My Page C19).** Append-only migration 20261031130000\_prospect\_secondary\_contact adds contact\_kind and replaces the unique constraint UX\_sales\_prospect\_contacts\_prospect on (prospect\_id) with UX\_sales\_prospect\_contacts\_prospect\_kind on (prospect\_id, contact\_kind): at most one PRIMARY and at most one SECONDARY row per prospect. The primary contact stays mandatory (enforced by the API: Create, Resubmit and Edit always carry or keep a primaryContact). The secondary contact has the same fields, validation and confidentiality as the primary contact; its email must differ from the primary email (compared trimmed and lower-cased, 400/0001). Edit adds, replaces or removes it, Resubmit carries it whole (absent removes it). It is frozen while a review is pending, and is part of the approval subject digest and the tp1 version only when present (byte-identical otherwise). It is contact data only, never an Identity user, a verified channel or an invitation; Send Payment Details may address it as the SECONDARY recipient (3.5.11.23). Audit metadata and logs carry no contact value or address.

## 4\. Example record / safe projection

```json
{
  "contactName": "Example Contact",
  "designation": "Manager",
  "email": "contact@example.org",
  "countryCode": "+91",
  "mobileNumber": "9876543210"
}
```

This illustrative projection omits generated IDs/stamps; actual persistence requires every NOT NULL field in the schema. Examples do not relax constraints.

## 5\. Ownership, privacy and transactions

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

Primary and secondary contacts are contact data, not an Identity user, verified email/phone, legally authorised signatory or invitation. Names/email/phone and free-text notes are confidential. Store under existing SQL encryption/access controls; no new field-encryption secret is introduced. Redact bodies/PII/notes from logs, traces and generic Audit changes/metadata. Audit only registered safe field names, IDs, statuses, routing revision and counts; add both publish validation and read-side metadata allow-lists. No raw prospect payload in generic approval JSON.

## 6\. Migration and seeding

Coordinate the one explicitly open baseline owner. If that baseline has closed, use append-only migrations preserving existing IDs and operational states. Do not reset brownbox\_dev or shared environments. Add cross-module FKs after both tables exist and use NO ACTION. Use DATETIME2(3) UTC defaults; row\_version is server-maintained ROWVERSION, never user-supplied. Referenced rows are retained. No hard-delete API is introduced.

## 7\. Developer tests and release gates

Real SQL tests for required/CHECK/unique/FK constraints, concurrent duplicate registration, admission/decision/routing rollback, one successful replay, role revocation, reviewer/owner deactivation, metadata edits and historical snapshot stability. Parameterized queries, bounded counts and high-volume query plans. No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.

## SQL Server rowversion compatibility

Retain the integrated repository's nullable Prisma/SQL Server rowversion declaration where required by provider limitations. The value remains server-generated and logically required for a persisted entity's version contract: no client writes, synthetic zero or null-as-valid-version. Verify actual SQL metadata/generated values in fresh-database tests. Missing stamp is an integrity/availability failure before ETag issuance/comparison, never a concurrency bypass. Do not change unrelated tables merely to normalize declarations.

## Change note 2026-11-01

contact\_kind and the (prospect\_id, contact\_kind) unique rule (PO decision 2026-10-31, My Page C19) were folded into the schema and constraints above; implemented on local branch feat/my-page, local validation only, GitHub CI and deployment unverified.
