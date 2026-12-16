---
pageId: "118095971"
title: "3.3.5.1. Tenant Management Code Constants"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-11-01T18:26:56.970Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118095971/3.3.5.1.+Tenant+Management+Code+Constants"
parentId: "117833956"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.5. Tenant Management Constants and Configuration"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.5.1. Tenant Management Code Constants

**Approved design —** 2026-10-18

## 1\. Closed vocabulary

| Constant | Meaning/values |
| --- | --- |
| TENANT\_CATALOGUE\_KIND | BANK\_TYPE, CBS; facade also supports CRM-owned LEAD\_SOURCE through its port |
| REFERENCE\_STATUS | ACTIVE, INACTIVE |
| GEOGRAPHIC\_KIND | STATE, UNION\_TERRITORY |
| TENANT\_CODE\_PREFIX | TEN-; sequence start1001, no recycle |
| TIER\_SCHEME\_STATUS | ACTIVE, RETIRED; immutable whole-scheme revisions |

## 2\. Error registry

Preserve shared error messages and typed errors. New allocations require repository collision check; table does not prove registration.

| appCode | HTTP | Message |
| --- | --- | --- |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed |
| 0003 | 413 | Request payload too large |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1043 | 403 | Password change required |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2009 | 403 | Recent MFA assurance required |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4010 | 404 | Reference data not found |
| 4011 | 409 | Reference code already exists |
| 4012 | 422 | Reference data is not eligible |
| 4013 | 428 | Required Tenant Management request precondition is missing |
| 4014 | 412 | Tenant Management state changed; refresh and retry |
| 4015 | 409 | Tier ranges must cover positive branch counts without gaps or overlaps |
| 4016 | 503 | Tenant Management temporarily unavailable |
| 4017 | 429 | Tenant Management rate limit exceeded |
| 4018 | 409 | Tenant Management idempotency key conflicts with an earlier request |

## 3\. Validation and limits

UUID selectors; repeated/unknown queries/body fields rejected400/0001. Canonical tenant registration trim/NFC/uppercase retaining punctuation; literal escaped search, no wildcard semantics. Header names use shared constants. Lead ratings are code constants, not editable seed rows. Labels/mappings are metadata, not env variables.

## 4\. Audit transitions

Tenant: BANK\_PROSPECT\_IDENTITY\_CREATED, REFERENCE\_ENTRY\_CREATED/UPDATED/ACTIVATED/DEACTIVATED, TIER\_SCHEME\_PUBLISHED (source tenants/category TENANT\_MANAGEMENT). CRM: PROSPECT\_SUBMITTED, PROSPECT\_ACCEPTED, PROSPECT\_REJECTED, PROSPECT\_WITHDRAWN, PROSPECT\_RESUBMITTED, PROSPECT\_ARCHIVED/RESTORED, PROSPECT\_OWNER\_ASSIGNED (sales-crm/SALES\_CRM). Approvals: APPROVAL\_REQUESTED/APPROVED/REJECTED/CANCELLED/REASSIGNED (approvals/APPROVAL). Resource types TENANT, SALES\_PROSPECT, APPROVAL\_REQUEST, REFERENCE\_ENTRY, BANK\_TIER\_SCHEME. Only actual transitions emit; no-op/replay does not. Register publisher and read projection before exposure; safe metadata IDs/revision/status/reasonCode only, never notes/contacts.

## 4012 eligibility definition and error subrange

422/4012 Reference data is not eligible means a new Create/Resubmit selected inactive or otherwise forbidden bank-type/CBS/state/lead-source metadata. It was already defined in this constants table; it is not a generic CRUD not-found error. Catalogue administration of an existing inactive entry remains permitted by its operation policy.404/4010 is a missing/mismatched administrative catalogue entry;409/4011 is duplicate code.

## Audit resource mapping and projection reconciliation

| Registered producer | Event family | resourceType |
| --- | --- | --- |
| tenants | BANK\_PROSPECT\_IDENTITY\_CREATED | TENANT |
| tenants | REFERENCE\_ENTRY\_CREATED / UPDATED / ACTIVATED / DEACTIVATED | REFERENCE\_ENTRY |
| tenants | TIER\_SCHEME\_PUBLISHED | BANK\_TIER\_SCHEME |
| sales-crm | PROSPECT\_SUBMITTED / ACCEPTED / REJECTED / WITHDRAWN / RESUBMITTED / ARCHIVED / RESTORED / OWNER\_ASSIGNED | SALES\_PROSPECT |
| approvals | APPROVAL\_REQUESTED / APPROVED / REJECTED / CANCELLED / REASSIGNED | APPROVAL\_REQUEST |

Expand slash-separated suffixes using the full event prefix shown. Emit only actual implemented transitions. Metadata may contain only explicitly registered safe IDs, state/reason codes, revisions and counts; never free-text notes, contact values or request bodies. The exact per-event key allow-list must be copied and checked against audit-metadata-projection.ts and publisher validation before final acceptance. That source file was not supplied with this report, so no code-derived key table is asserted by this publication. Unknown keys remain undisclosed; do not relax central Audit validation.

## Tenant lifecycle constants (Active Clients) - built locally, not pushed, not deployed

**Built locally on feat/active-clients (slice 1, commit a8a463b; BANK\_UPDATED slice 4, commit 75d900b); not pushed, not deployed, GitHub CI not run.** Source: docs/decisions/2026-11-01-active-clients.md (A2, A3, Constants section), ADR-0065; PO-approved 2026-11-01. File: src/modules/tenants/domain/tenant-management-constants.ts. Where a value here differs from the current vocabulary above (organisation\_status PROSPECT only), this section governs.

| Constant | Value(s) | Description |
| --- | --- | --- |
| TENANT\_ORGANISATION\_STATUS | PROSPECT, ACTIVE, INACTIVE | Closed vocabulary of tenants.organisation\_status. The module constant, the CK\_tenants\_organisation\_status CHECK and the Joi/drift spec move together. ACTIVE is the platform word for operational that ADR-0042 already reserves; INACTIVE is the word every other platform entity uses for a switched-off entity. ARCHIVED is UI wording and an input alias of the Active Clients status query only: never stored or returned. SUSPENDED was rejected (Identity uses it for a user state; TenantSuspendedException 4002 is the error, not the state). |
| OPERATIONAL\_ORGANISATION\_STATUS | \['ACTIVE'\] | The only operational status. PROSPECT and INACTIVE are not operational (the Tenant Resolver answers TenantSuspendedException 4002, 403, for them; ADR-0042 addendum). |

### Allowed transitions (Tenant Management is the only writer)

| From | To | Caused by | Where |
| --- | --- | --- | --- |
| PROSPECT | ACTIVE | Confirm Payment | TENANT\_LIFECYCLE\_PORT.activate, in the Confirm Payment transaction (built, slice 1) |
| PROSPECT | ACTIVE | One-time backfill | Migration data step |
| ACTIVE | INACTIVE | Deactivate Client (Super Admin) | TENANT\_LIFECYCLE\_PORT.deactivate |
| INACTIVE | ACTIVE | Restore Client (Super Admin) | TENANT\_LIFECYCLE\_PORT.restore |

No other transition exists. Each transition is a conditional UPDATE ... WHERE organisation\_status = <from>; a lost race is a typed refusal. Port outcomes (3.5.4.I1): ACTIVATED, ALREADY, NOT\_FOUND, WRONG\_STATE, UNAVAILABLE.

### Audit events and lock name

| Constant | Value | Description |
| --- | --- | --- |
| Audit events (resource type TENANT) | BANK\_ACTIVATED, BANK\_DEACTIVATED, BANK\_RESTORED, BANK\_UPDATED | Published in the same transaction as the change. BANK\_ACTIVATED is published by Tenant Management inside Confirm Payment; the existing TARGET\_PAYMENT\_CONFIRMED is unchanged. BANK\_UPDATED (slice 4) carries ids, the code and the field count in metadata and a changes list of the changed field names, with before and after values for registrationNumber (canonical stored forms) and bankTypeId (catalogue ids) only (PO ruling A27, 2026-11-01); no contact, name, email, phone or address value. This corrects the earlier wording of this row, which said never a registration number. |
| Lock name | tenants:lifecycle:<tenantId> | Lower-cased tenant id, Exclusive. Canonical lock-order step 3 as built (design label 2a; later steps renumbered 4 to 14; see 3.3.1.3). |

Error registry: no new Tenant Management error code. 4002 (TenantSuspendedException, 403) gains the definition the bank is not ACTIVE; see 3.3.1.3 and 3.3.12.6.
