---
pageId: "118096022"
title: "3.7.11. Tenant and Sales Reference Data Seeder"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-30T07:00:31.660Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118096022/3.7.11.+Tenant+and+Sales+Reference+Data+Seeder"
parentId: "97550339"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap","3.7.1. Role Data Seeder"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.11. Tenant and Sales Reference Data Seeder

**Approved design —** 2026-10-18

**Amended 2026-10-30 (PO decisions of the Sales Pipeline phase 1, docs/decisions/2026-10-29-sales-pipeline-phase-1.md); implemented on local branch feat/sales-pipeline, local validation only.** Bank types, CBS, lead sources and the tier scheme below replace the 18 October values. The old values are removed (not deactivated) by migration 20261029120000\_sales\_pipeline\_reference\_data, which is guarded: it refuses with a clear error if a prospect still references an old lead source.

## 1\. Deterministic seed identity

Source-controlled seed namespace UUID cd97b813-9764-54dd-86ac-4206ca5afb30. UUIDv5 keys: tenant.bank-type.<code>; tenant.cbs.<code>; geography.IN.<stable-code>; sales.lead-source.<code>; tenant.tier.scheme.2 and tenant.tier.scheme.2.<tier-code>. Persist literal generated UUIDs in the reviewed catalogue; never regenerate random IDs at each deploy. These IDs are references, not security secrets.

## 2\. Required catalogue rows

| Catalogue | Code | Display |
| --- | --- | --- |
| Bank type | UCB | UCB |
| Bank type | CREDIT\_SOCIETY | Credit Society |
| Bank type | NBFC | NBFC |
| CBS | JJIT\_CBS | JJIT Core Banking Solution |
| CBS | FINACLE | Infosys Finacle |
| CBS | TRUST\_BANK | TrustBankCBS |
| CBS | TCS\_BANCS | TCS BaNCS |
| CBS | CUSTODIAN | Custodian Core Banking |
| CBS | E\_BANKER | e-Banker |
| CBS | SWIFTCORE | SwiftCore CBS |
| CBS | FINACUS | Finacus Core Banking |
| Lead source | INBOUND | Inbound |
| Lead source | TEAM | Team |
| Lead source | CAMPAIGN | Campaign |
| Lead source | EXTERNAL | External |

## 3\. States and Union Territories

Reviewed seed input must include all states/UTs in the Government directory, with stable codes and declared STATE/UNION\_TERRITORY kind. Reference checked18October2026: [Government of India directory](https://igod.gov.in/sg/district/states). Pin source snapshot/date; never scrape on startup. Directory display labels: Andaman and Nicobar Islands; Andhra Pradesh; Arunachal Pradesh; Assam; Bihar; Chandigarh; Chhattisgarh; Dadra and Nagar Haveli and Daman and Diu; Delhi; Goa; Gujarat; Haryana; Himachal Pradesh; Jammu and Kashmir; Jharkhand; Karnataka; Kerala; Ladakh; Lakshadweep; Madhya Pradesh; Maharashtra; Manipur; Meghalaya; Mizoram; Nagaland; Odisha; Puducherry; Punjab; Rajasthan; Sikkim; Tamil Nadu; Telangana; Tripura; Uttar Pradesh; Uttarakhand; West Bengal. Verify official changes before deployment and reconcile display labels by reviewed reference-data update, preserving IDs. All India is not a row.

## 4\. Tier seed

Complete scheme version 2 (replaces the three-tier version 1, retired on existing databases by migration 20261029120000): TIER\_1/Tier 1 \[1,15\], TIER\_2/Tier 2 \[16,50\], TIER\_3/Tier 3 \[51,100\], TIER\_4/Tier 4 \[101,250\], TIER\_5/Tier 5 \[251,500\], TIER\_6/Tier 6 \[501,NULL\]. Atomic initial insert and coverage checks. Existing active admin scheme always wins; ordinary reruns do not retire/reactivate/overwrite it. No price values or bank data seeded.

## 5\. Ordering and invariants

Migrations then reference permissions/roles, bank/CBS/states/tiers and lead-source rows, role grants and normal existing root bootstrap. Insert missing records, preserve status/name/order/runtime additions. Conflicting immutable code/ID/discriminator or incomplete ranges stops safely. Do not hard-delete or recreate operational rows; the one exception is migration 20261029120000\_sales\_pipeline\_reference\_data, which removes the superseded 18 October bank type, CBS and lead-source rows and retires scheme version 1, and refuses with a clear error if a prospect still references an old lead source. Sequences initialize only on new schema and never reset on seed. Report created/existing/conflict counts without PII. Fresh expected reference rows: 3 bank types, 8 CBS, 4 lead sources, 36 geographic subdivisions and 6 rules in one initial scheme (version 2).

## 6\. Tests

Run twice, edit/deactivate metadata, publish scheme 3, run again and verify changes preserved. Check stable FKs, no extra bank types or CBS, one active scheme, all branch boundaries 1/15/16/50/51/100/101/250/251/500/501/1000000, concurrency and deliberate corrupt seed failure.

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
