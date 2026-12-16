---
pageId: "137920522"
title: "3.6.11.7. Sales Organisation Details"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-31T21:04:57.937Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137920522/3.6.11.7.+Sales+Organisation+Details"
parentId: "117866706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.11. Sales CRM Data Model"]
modules: ["sales-organisation-details"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.11.7. Sales Organisation Details

**Approved design — 2026-10-31 (PO decisions in docs/decisions/2026-10-31-my-page.md, C7, C12, C16 and the PO rulings of 2026-11-01); implemented on local branch feat/my-page (2026-11-01, migration 20261031090000\_my\_page). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** New error allocations require repository-wide collision checks before implementation. Module order: Tenant 4, Sales CRM 11, Approvals 12; preserve existing section numbering where offsets already exist.

## 1\. Entity name, owner and purpose

`sales_organisation_details` — 3.6.11.7. Sales Organisation Details. Owner: Sales CRM. A single-row table holding the organisation's own legal identity, billing contacts and bank account, which Send Payment Details (3.5.11.23) emails to a bank's contact. Managed by a Super Admin from their profile through `GET` and `PUT /sales/organisation-details` (3.5.11.25 and 3.5.11.26). Created by migration `20261031090000_my_page`. Rule: PO decision M13.

## 2\. Full schema

Lengths, types and nullability below are those of the migration 20261031090000\_my\_page. Required (NOT NULL): legal\_name and the six bank fields (beneficiary\_name, bank\_name, branch, account\_number, ifsc\_code, account\_type). The other business columns are optional and NULL when not given. Formats (PO ruling C16, checked by the API): CIN ^\[LU\]\[0-9\]{5}\[A-Z\]{2}\[0-9\]{4}\[A-Z\]{3}\[0-9\]{6}$, GSTIN ^\[0-9\]{2}\[A-Z\]{5}\[0-9\]{4}\[A-Z\]\[1-9A-Z\]Z\[0-9A-Z\]$, PAN ^\[A-Z\]{5}\[0-9\]{4}\[A-Z\]$, pincode ^\[1-9\]\[0-9\]{5}$, IFSC ^\[A-Z\]{4}0\[A-Z0-9\]{6}$, account number 9 to 18 digits, phone the 25-character office-phone rule.

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| singleton\_key | TINYINT | PK NOT NULL; CHECK (singleton\_key = 1) CK\_sales\_organisation\_details\_singleton | Forces at most one row |
| legal\_name | NVARCHAR(200) | NOT NULL | Organisation legal name (emailed) |
| trade\_name | NVARCHAR(200) | NULL | Trade name |
| cin | VARCHAR(21) | NULL | Corporate identification number |
| gstin | VARCHAR(15) | NULL | GST identification number |
| pan | VARCHAR(10) | NULL | Permanent account number |
| registered\_address | NVARCHAR(500) | NULL | Registered address |
| city | NVARCHAR(100) | NULL | City |
| state | NVARCHAR(100) | NULL | State |
| pincode | VARCHAR(6) | NULL | Postal code |
| billing\_contact\_name | NVARCHAR(150) | NULL | Billing contact name |
| billing\_email | NVARCHAR(320) | NULL | Billing email |
| billing\_phone | VARCHAR(25) | NULL | Billing phone |
| support\_email | NVARCHAR(320) | NULL | The organisation's own support email (stored; never sent in the payment email) |
| beneficiary\_name | NVARCHAR(200) | NOT NULL | Bank beneficiary name (emailed) |
| bank\_name | NVARCHAR(150) | NOT NULL | Bank name (emailed) |
| branch | NVARCHAR(150) | NOT NULL | Bank branch (emailed) |
| account\_number | VARCHAR(18) | NOT NULL | Bank account number; sensitive (section 4) |
| ifsc\_code | VARCHAR(11) | NOT NULL | IFSC code (the API field is ifscCode) |
| account\_type | VARCHAR(10) | NOT NULL; CHECK CURRENT \| SAVINGS CK\_sales\_organisation\_details\_account\_type | Account type |
| updated\_by | UNIQUEIDENTIFIER | NOT NULL; FK users (NO ACTION) sales\_organisation\_details\_updated\_by\_fkey | Last editing Super Admin |
| updated\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| row\_version | ROWVERSION | Nullable Prisma declaration (provider limitation); server-generated | ETag and If-Match input; token prefix `od1.` |

## 3\. Constraints, indexes and lifecycle

- **Singleton rule.** `singleton_key` is the primary key with a CHECK that it equals 1, so a second row cannot exist. The row is never seeded and never deleted: it does not exist until the first successful PUT, which inserts it (an upsert on key 1). Until then GET reports not configured and Send Payment Details is refused with 409/4120 (organisation details not configured).

- **Write.** `PUT` replaces the whole record (a null or absent optional field is cleared); fresh MFA (403/2009) is checked before the body or If-Match is read. The first PUT, when no row exists, needs no If-Match; once the row exists If-Match with the current od1. token is required: missing 428/4104, malformed or repeated 400/0001, stale 412/4122 (an If-Match sent before any save is stale too). A save that changes nothing succeeds and writes and audits nothing.

- `CHECK account_type IN ('CURRENT','SAVINGS')`. No other index is needed; the table has one row.

## 4\. Ownership, privacy and sensitivity

- Access: `SALES_CRM.ORGANISATION_DETAILS.READ` is held by everyone who holds `SALES_CRM.TARGET.PAYMENT_SEND` (Super Admin, Head, Manager, Executive); `SALES_CRM.ORGANISATION_DETAILS.UPDATE` is Super Admin only. Read-only for everyone but Super Admin. Responses are `Cache-Control: no-store`.

- **Sensitivity.** `account_number` is a sensitive field: it joins the sensitive field names list and is masked in logs and audit (utility `mask-account-number.ts`). Get Organisation Details (3.5.11.25) returns the full values, including the account number, to every permitted reader (the payment email carries it anyway; PO ruling C7). Confidential under existing SQL encryption and access controls; no new field-encryption secret is introduced.

- The email sent to a bank contact carries the legal name, bank details and bank name only. Never log or audit any value of this table.

## 5\. Audit rule

Every successful change publishes `ORGANISATION_DETAILS_UPDATED` in the same SQL transaction with the changed field names only, never values (the account number is never present in any form); resource type SALES\_ORGANISATION\_DETAILS, resource id the singleton key, audit category and source module Sales CRM. Permission and fresh-MFA refusals are audited by Authorization (ACCESS\_DENIED, STEP\_UP\_MFA\_REQUIRED). Business refusals (404, 409, 412) produce no Sales CRM event: a refusal-audit pattern is an open PO question recorded as G4 of docs/decisions/2026-10-31-my-page.md. Logs: `warn` on store outage; never an address or account number.

## 6\. Migration and seeding

Created by `20261031090000_my_page`. Never seeded: no default or placeholder bank details may exist. Append-only; do not reset shared databases.

## 7\. Developer tests and release gates

Real SQL tests: second row refused by the singleton check; first PUT creates, later PUT needs `If-Match`; stale token 412; non-Super-Admin PUT refused 2008; no MFA 2009; audit carries field names only; account number masked in logs and audit; Send Payment Details refused 4120 before configuration. Publication is not test evidence.
