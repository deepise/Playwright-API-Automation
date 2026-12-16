---
pageId: "118915074"
title: "3.6.4.6. Tenant Bank Published Read View"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-19T11:20:09.649Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118915074/3.6.4.6.+Tenant+Bank+Published+Read+View"
parentId: "117833939"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.4. Tenant Management Data Model"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.4.6. Tenant Bank Published Read View

**Published shared-database read contract — 19 October 2026.** Tenant owns this view. The implementation session reports tenant\_bank\_projection exists; this publication defines the boundary and does not independently verify its DDL, migration or deployment.

## 1\. Purpose and ownership

`tenant_bank_projection` is Tenant Management’s read-only bank identity/reference projection for Sales CRM and Approvals. It is a third published view alongside Identity’s eligibility and directory views. This is an explicit ADR-0006 module-boundary exception: exporting a name does not remove shared-database coupling. Tenant alone owns schema changes and all underlying writes. It is a view, not another physical entity or HTTP/internal API count.

## 2\. Published row and field contract

| Published columns | SQL/read type | Contract |
| --- | --- | --- |
| tenant\_id | UNIQUEIDENTIFIER | Not null; one row per Tenant; stable identifier |
| tenant\_code | VARCHAR(32) | Not null; immutable TEN- code |
| bank\_name | NVARCHAR(200) | Not null; bank display name |
| registration\_number | NVARCHAR(100) | Not null; bank registration identity; scope-protected |
| bank\_type\_id / bank\_type\_code / bank\_type\_name | UUID / VARCHAR / NVARCHAR | ID required; reference labels nullable only on an integrity gap |
| head\_office\_location / website | NVARCHAR(200) / NVARCHAR(2048) | Website nullable |
| street\_address / city / district / pin\_code | NVARCHAR(500) / NVARCHAR(100) / NVARCHAR(100) / CHAR(6) | Required bank address fields |
| state\_id / state\_code / state\_name / state\_kind | UUID / CHAR or VARCHAR / NVARCHAR / VARCHAR | State ID required; published reference labels retained for historical inactive rows |
| branch\_count / employee\_count | INT / INT | Branches required; employees nullable |
| tier\_rule\_id / scheme\_id / scheme\_version | UUID / UUID / INT | Required immutable commercial-tier reference; never substitute the currently active scheme |
| tier\_code / tier\_name / min\_branches / max\_branches | VARCHAR / NVARCHAR / INT / INT | Only max\_branches nullable on an open-ended last range |
| core\_banking\_solution\_id / cbs\_code / cbs\_name | UUID / VARCHAR / NVARCHAR | ID required; joined label integrity checked |
| existing\_mis\_solution | NVARCHAR(500) | Nullable text; not generic Audit metadata |
| organisation\_status | VARCHAR(30) | PROSPECT in this slice; not operational tenant authority |
| created\_at / updated\_at | DATETIME2(3) | UTC bank record timestamps |
| tenant\_row\_version / bank\_type\_row\_version / state\_row\_version / cbs\_row\_version / scheme\_row\_version | BINARY(8) projections of ROWVERSION | Opaque read evidence, not caller editable; never use null as a valid stamp |

Each grouped field above is a distinct exported column; types and lengths follow the owning 3.6.4.1–3.6.4.5 columns. No SELECT \* dependency. SQL aliases and the typed read DTO must agree and be covered by contract tests. Do not expose raw row-version bytes in ordinary public JSON.

## 3\. Row construction and integrity

Start with tenants; LEFT JOIN bank-type and CBS catalogue references, geographic subdivision, and the immutable tier rule plus its originating scheme. Do not filter inactive historical references or join to the newest scheme. Enforce BANK\_TYPE/CBS kind matching. Missing required references or stamps must remain detectable and fail the owning composed read with 500/0000 and integrity telemetry, rather than silently dropping a bank or returning null as valid required data. Current eligibility of new selections is validated by Tenant’s mutation contracts, not by excluding historical rows from this view.

## 4\. Consumers and transaction rules

CRM/Approvals may read only explicitly selected exported fields through the reviewed typed read contract, with the same caller SQL transaction/UOW where required. They may not query Tenant’s underlying tables/repositories directly or write through the view. The resource name is not an authorization grant. Apply current prospect/approval disclosure scope before returning data or counts. Approval detail reads retain registered bank identity after a catalogue entry becomes inactive. Provider/Authorization errors retain their typed mapping.

## 5\. Exclusions

No primary-contact person, sales notes, proposed/effective owner, approval decisions, Identity credentials or user contacts are in this view. Those remain owned and composed through CRM/Approvals/Identity contracts. A prospect identity is not proof of an operational bank tenant, region or branch and does not unblock bank-user invitations, organization-scoped access or operational provisioning.

## 6\. Migration and compatibility

Tenant owns view DDL and migration ordering: create the five Tenant physical tables before creating the view; remove dependent views before changing referenced columns. Coordinate the single open baseline owner only while the baseline is still open. Once closed, use append-only migrations; no reset of shared databases. Changes to exported names/types/nullability require consumer review and compatibility tests. The repository ADR-0006 addendum must name all three published views and explicitly supersede any “first and only” wording; that repository change has not been made by this Confluence publication.

## 7\. Version semantics and privacy

Read versions come from the relevant owning record/reference stamps and immutable scheme identity. No new database ROWVERSION is synthesized for the view. Do not hash evaluation time or unrelated login activity. These fields feed the owning aggregate’s canonical tp1./ap1. contract as applicable; a bank projection alone is not the entire prospect or approval version. Registration/address/MIS values are scope-protected business data and must not be copied into generic logs or Audit metadata.

## 8\. Required verification

Fresh migration deployment and view selection; exactly one row per bank; required-reference integrity gaps; inactive catalogue/history retention; tier snapshot stability after a new scheme; same-UOW rollback visibility; consumer scoping; no forbidden cross-module writes; version change on relevant metadata edits; no new HTTP counts. Review actual implementation aliases and DDL against this contract before final acceptance. Local checks, GitHub CI and deployed read-back are reported separately.

## 9\. References

3.6.4 Tenant Data Model [[3.6.4. Tenant Management Data Model]] · 3.4.5.1 Tenant Utilities [[3.4.5.1. Tenant Metadata and Bank Identity Utilities]] · 3.4.12.3 Prospect Utilities [[3.4.12.3. Prospect Pipeline Utilities and Approval Adapter]] · 3.4.14.1 Approval Utilities [[3.4.14.1. Approval Routing and Decision Utilities]]
