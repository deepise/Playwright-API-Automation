---
pageId: "117964846"
title: "3.6.4.3. Indian States and Union Territories"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-19T11:22:41.644Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117964846/3.6.4.3.+Indian+States+and+Union+Territories"
parentId: "117833939"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.4. Tenant Management Data Model"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.4.3. Indian States and Union Territories

**Approved design —** 2026-10-18

## 1\. Entity name, owner and purpose

`geographic_subdivisions` — 3.6.4.3. Indian States and Union Territories. Storage: shared platform SQL schema, accessed only through the owning module's contracts. This slice is reported implemented locally; the status index records evidence and remaining gates.

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| state\_id | UNIQUEIDENTIFIER | PK NOT NULL | Stable seeded identifier |
| country\_code | CHAR(2) | NOT NULL DEFAULT IN CHECK IN | Current country scope |
| code | VARCHAR(10) | NOT NULL UNIQUE | Platform stable codes; not a legal identifier |
| name | NVARCHAR(100) | NOT NULL | Official state/UT label from reviewed seed |
| kind | VARCHAR(20) | NOT NULL CHECK STATE/UNION\_TERRITORY | Subdivision type |
| status | VARCHAR(10) | NOT NULL DEFAULT ACTIVE CHECK ACTIVE/INACTIVE | Controlled reference lifecycle |
| sort\_order | INT | NOT NULL DEFAULT 0 | Name order secondary to stable ID |
| created\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| updated\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| row\_version | ROWVERSION | Nullable declaration where required by the existing Prisma/SQL Server mapping; server-generated | Reference version |

## 3\. Constraints, indexes and lifecycle

Seed all 36 current states/UTs from a pinned reviewed Government of India directory snapshot, with stable UUIDs and source/review date. Official reference: https://igod.gov.in/sg/district/states . Public directory names were checked during design; implementation must pin the actual reviewed dataset, not scrape on startup.

State/UT reference data has no free-form Super Admin CRUD in this slice. Official changes use reviewed versioned seed/migration preserving IDs and history. All India is a filter sentinel (omit stateId), never a stored state row.

Index(status,name,state\_id). No district FK/table or state-manager allocation exists yet. State selection gives no ownership, routing or geographic permission. City and district remain bounded text.

## 4\. Example record / safe projection

```json
{
  "code": "IN-MH",
  "name": "Maharashtra",
  "kind": "STATE",
  "countryCode": "IN"
}
```

This illustrative projection omits generated IDs/stamps; actual persistence requires every NOT NULL field in the schema. Examples do not relax constraints.

## 5\. Ownership, privacy and transactions

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

Primary Contact is contact data, not an Identity user, verified email/phone, legally authorised signatory or invitation. Names/email/phone and free-text notes are confidential. Store under existing SQL encryption/access controls; no new field-encryption secret is introduced. Redact bodies/PII/notes from logs, traces and generic Audit changes/metadata. Audit only registered safe field names, IDs, statuses, routing revision and counts; add both publish validation and read-side metadata allow-lists. No raw prospect payload in generic approval JSON.

## 6\. Migration and seeding

Coordinate the one explicitly open baseline owner. If that baseline has closed, use append-only migrations preserving existing IDs and operational states. Do not reset brownbox\_dev or shared environments. Add cross-module FKs after both tables exist and use NO ACTION. Use DATETIME2(3) UTC defaults; row\_version is server-maintained ROWVERSION, never user-supplied. Referenced rows are retained. No hard-delete API is introduced.

## 7\. Developer tests and release gates

Real SQL tests for required/CHECK/unique/FK constraints, concurrent duplicate registration, admission/decision/routing rollback, one successful replay, role revocation, reviewer/owner deactivation, metadata edits and historical snapshot stability. Parameterized queries, bounded counts and high-volume query plans. No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.

## Pinned geography seed dataset — review correction

The following is the approved InsightBox application seed mapping. Codes are stable platform identifiers, not a representation that a particular ISO revision was verified. UUIDv5 namespace cd97b813-9764-54dd-86ac-4206ca5afb30; exact key geography.IN.<full platform code>, for example geography.IN.IN-MH. country\_code=IN,status=ACTIVE for all rows. Preserve IDs on official label updates; no extra user approval is needed to generate the seed file from this published table. Verify dataset integrity/source names before deployment and report any official-source discrepancy.

| Platform code | Display name | Kind | sort\_order | state\_id |
| --- | --- | --- | --- | --- |
| IN-AN | Andaman and Nicobar Islands | UNION\_TERRITORY | 1 | 9c415c46-0828-5360-9da4-9a0bb94090a8 |
| IN-AP | Andhra Pradesh | STATE | 2 | e3a50885-3e3d-55b1-8a95-0885f0a591b2 |
| IN-AR | Arunachal Pradesh | STATE | 3 | 1dcee6c2-b2d7-5ec2-8c92-48a87f27b2c6 |
| IN-AS | Assam | STATE | 4 | 954a0a7d-b4a2-543e-84d5-47f332da0b1b |
| IN-BR | Bihar | STATE | 5 | 997dd2a7-b9f4-592c-9658-ed427a9e6699 |
| IN-CH | Chandigarh | UNION\_TERRITORY | 6 | 73996fc3-8e0e-5539-9c9d-e1f1eef61726 |
| IN-CG | Chhattisgarh | STATE | 7 | 2811cbd7-1205-53a2-9c0a-ed51c3879888 |
| IN-DH | Dadra and Nagar Haveli and Daman and Diu | UNION\_TERRITORY | 8 | d47ec7cb-f891-5a50-8b00-46bdd2f13b73 |
| IN-DL | Delhi | UNION\_TERRITORY | 9 | 65d26500-faba-56d9-b186-0ed4445aea2e |
| IN-GA | Goa | STATE | 10 | 7173dfce-ea74-5076-8445-9b4bc46c4958 |
| IN-GJ | Gujarat | STATE | 11 | 658f5524-085f-5125-9a9c-29e2e7eb935d |
| IN-HR | Haryana | STATE | 12 | 5357e5ce-21ef-5c0d-aa5c-1a703b8e75fe |
| IN-HP | Himachal Pradesh | STATE | 13 | f33e7c27-f7e6-590f-aee8-a967930fd879 |
| IN-JK | Jammu and Kashmir | UNION\_TERRITORY | 14 | e60d01f2-78f7-5bef-a52a-1ce5fed775c2 |
| IN-JH | Jharkhand | STATE | 15 | 1781a8fa-3c08-5675-bf7b-de6df040cbce |
| IN-KA | Karnataka | STATE | 16 | 67ee57ee-ea0a-5539-9139-1e18198678ba |
| IN-KL | Kerala | STATE | 17 | 9cae7726-0d5b-58a7-b88f-f08ed79cf971 |
| IN-LA | Ladakh | UNION\_TERRITORY | 18 | e5e374e4-49ff-513a-a3da-10006be36738 |
| IN-LD | Lakshadweep | UNION\_TERRITORY | 19 | 50c44499-5c6d-592c-829e-eb4f5064c863 |
| IN-MP | Madhya Pradesh | STATE | 20 | 8f1f08f9-7db5-5fd4-8405-995f6ed6e29a |
| IN-MH | Maharashtra | STATE | 21 | d463efe8-ae0b-520d-9f98-8cb0a0ce3de3 |
| IN-MN | Manipur | STATE | 22 | 5f0afb27-f2db-584f-976c-6925d7c34014 |
| IN-ML | Meghalaya | STATE | 23 | 5e160f4e-797d-53d1-8b90-05ac4534535e |
| IN-MZ | Mizoram | STATE | 24 | e42df5e4-8858-5f0b-a366-a655b6f420aa |
| IN-NL | Nagaland | STATE | 25 | 42967b14-e90c-5eb0-b5d1-b263439613d8 |
| IN-OD | Odisha | STATE | 26 | 49e1a3a0-1236-55ed-b816-8c62ed9bdacb |
| IN-PY | Puducherry | UNION\_TERRITORY | 27 | 1179f62d-be6e-5e90-8271-ae4ce46c7c17 |
| IN-PB | Punjab | STATE | 28 | 0f160a09-1906-5202-a8af-3f3b61c9535d |
| IN-RJ | Rajasthan | STATE | 29 | 5128eb6a-9fa9-5db2-a24c-cfa2eadd87d1 |
| IN-SK | Sikkim | STATE | 30 | 82abb59d-5584-510d-8e76-5d80979274af |
| IN-TN | Tamil Nadu | STATE | 31 | 11c21275-106b-5a0c-b02f-ef09c78a182e |
| IN-TG | Telangana | STATE | 32 | 843b7430-ad51-548e-87aa-870cb7f57298 |
| IN-TR | Tripura | STATE | 33 | 72d11256-49b2-5998-b329-8b63d243272f |
| IN-UP | Uttar Pradesh | STATE | 34 | 4bc6371b-5670-5712-ae9b-1ac8aa520935 |
| IN-UK | Uttarakhand | STATE | 35 | 5e8cf2de-d46b-5c51-80b4-31ade0c932b0 |
| IN-WB | West Bengal | STATE | 36 | bc1dc8ae-4349-5df8-a479-196aad2cf5c8 |

## SQL Server rowversion compatibility

Retain the integrated repository's nullable Prisma/SQL Server rowversion declaration where required by provider limitations. The value remains server-generated and logically required for a persisted entity's version contract: no client writes, synthetic zero or null-as-valid-version. Verify actual SQL metadata/generated values in fresh-database tests. Missing stamp is an integrity/availability failure before ETag issuance/comparison, never a concurrency bypass. Do not change unrelated tables merely to normalize declarations.
