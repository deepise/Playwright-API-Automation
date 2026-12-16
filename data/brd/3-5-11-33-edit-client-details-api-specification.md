---
pageId: "137560365"
title: "3.5.11.33. Edit Client Details API Specification"
spaceKey: "MIDAS"
version: 9
lastModified: "2026-11-02T03:36:27.503Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137560365/3.5.11.33.+Edit+Client+Details+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.33. Edit Client Details API Specification

**Built 2026-11-01 (Active Clients slice 4, branch feat/active-clients, commit 75d900b).** Local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. The PO review of 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, review rulings R1 to R5) is built in. Publication is not CI or deployment evidence. New in the Active Clients release.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.33 Edit Client Details |
| Method / path | PATCH /api/v1/sales/clients/{tenantId} |
| Exposure | PUBLIC HTTP; authenticated; BUILT 2026-11-01 (commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed |
| Owner | Sales CRM (ClientEditService; bank part written through TENANT\_LIFECYCLE\_PORT.reviseClient, 3.5.4.I1) |
| Consumer | Active Clients frontend (details modal, Edit) |

Lets a Super Admin edit an ACTIVE client, from the details modal (decision A18). The editable fields are those captured when the bank was onboarded (Create Prospect's sections): bank name, bank type, registration number, website, head office location, street address, state, city, district, pincode, branch count, employee count, core banking solution, existing MIS, primary and optional secondary contact (name, designation, email, country code, mobile number, office phone), and the optional sales section (when it is sent, lead source and lead rating are required and the note is optional, exactly as Edit Prospect (3.5.11.11) takes it; PO ruling A31, 2026-11-01). Registration number and bank type are editable by Super Admin here (PO correction of 2026-11-01, A27). Not editable: tenantCode, the tier, the owner (Assign Prospect Owner owns that) and the stage. The tier is derived from the branch count by the active tier scheme exactly as in Add Prospect: there is no Tier input, and a Super Admin who changes the branch count changes the tier.

Why a separate route and not Edit Prospect (3.5.11.11): Edit Prospect is keyed by prospect id, gated by SALES\_CRM.PROSPECT.UPDATE and bound to the ACCEPTED, unarchived, PROSPECT rules and the registration and bank-type immutability that protect the pipeline; TenantRepository.revise is deliberately PROSPECT-only; the audit meaning differs (CLIENT\_UPDATED versus PROSPECT\_UPDATED); and one client path lets the pipeline refuse client banks.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.CLIENT.UPDATE (requiresStepUpMfa: true) with fresh MFA (403/2009 otherwise). Granted to Super Admin only; the actual Super Admin is also confirmed inside the transaction (PLATFORM\_SUPER\_ADMIN\_AUTHORITY), so a grant to another role would not widen it. Any other caller is 403/2008. The bank must be ACTIVE (404/4125 unknown or PROSPECT; 409/4126 INACTIVE).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | application/json; malformed JSON 400/0001 |
| If-Match | Required: the tp1. ETag from Get Client Details (3.5.11.30) or an earlier write; missing 428/4104; malformed or repeated 400/0001; stale 412/4105. The tp1. version already includes the bank projection stamp and the contacts. |
| Idempotency-Key | Required (428/4104 missing); operation sales-crm.clients.edit, resource the tenant id; a replay is answered before the consumed If-Match is examined, and, as built, answers the client's CURRENT details with its current ETag (the receipt stores only the tenant id, so that no contact is ever held in the ledger); same key with another body 409/4109 |
| Response | ETag: the new tp1. token; Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

Path tenantId: UUID (malformed 400/0001). No query parameter. Unknown body fields are 400/0001. The body is Create Prospect's sections, validated by the existing DTOs; the bank, address, organisation and primaryContact sections are required (a full replacement of the editable fields, as Edit Prospect). The sales section is optional (A31): absent leaves the sales data unchanged. The secondaryContact is optional: absent leaves it unchanged, an object adds or replaces it, null removes it (C19 of the My Page record).

```typescript
type RequestDto = {
  bank: { name: string; bankTypeId: string; registrationNumber?: string | null; headOfficeLocation: string; website?: string | null }; // registrationNumber and bankTypeId may differ from the stored values (A27); null is refused for a live client
  address: { stateId: string; streetAddress?: string | null; city?: string | null; district?: string | null; pinCode?: string | null };
  organisation: { branchCount: number; employeeCount?: number | null; coreBankingSolutionId?: string | null; existingMisSolution?: string | null };
  primaryContact: { name: string; designation?: string | null; email: string; countryCode: string; mobileNumber: string; officePhone?: string | null }; // officePhone: a single free-text field of at most 25 characters, as Add Prospect (see the A32 paragraph below)
  secondaryContact?: { name: string; designation?: string | null; email: string; countryCode: string; mobileNumber: string; officePhone?: string | null } | null; // absent: unchanged; object: add or replace; null: remove
  sales?: { leadSourceId: string; leadRating: 'HOT' | 'WARM' | 'COLD'; notes?: string | null; proposedOwnerUserId?: null }; // A31, mirrors Edit Prospect (3.5.11.11): the section is optional; when sent, leadSourceId and leadRating are required, notes optional, proposedOwnerUserId must be absent or null else 400/0001
};
```

The tier is never an input. The member names are those of the Edit Prospect DTO (3.5.11.11), which this route reuses unchanged; the sales section mirrors Edit Prospect (3.5.11.11): inside sales, leadSourceId and leadRating are required and notes is optional (1-2000 characters once trimmed), and proposedOwnerUserId must be absent or null (400/0001 otherwise; the owner changes only through Assign Prospect Owner). Unlike Edit Prospect, bank.bankTypeId and bank.registrationNumber may change, and an optional field sent as null or left out is cleared, except secondaryContact (own rule above).

**Contact phones (PO ruling A32, 2026-11-01, corrected).** The MOBILE number of a contact is stored and returned as a calling code plus a national number (canonical E.164), exactly as the Add Prospect mobile numbers are (3.5.11.1): the client sends countryCode and mobileNumber as separate fields, and the backend validates them with normalizePhoneNumber (src/shared/contact/phone-number.ts). The backend never assumes a country and never prefixes +91: a missing or wrong calling code is 400/0001. A +91 default in the frontend country dropdown is a frontend choice only. The OFFICE PHONE is the exception and stays exactly as Add Prospect (3.5.11.1) has it: ONE trimmed free-text field named officePhone of at most 25 characters, with no calling-code handling and no E.164 normalisation. Edit Client uses the same field and the same validation.

## 5\. Request JSON and HTTP example

```http
PATCH /api/v1/sales/clients/7ed1b478-f3d8-466f-9216-3e10eaa34001
Authorization: Bearer <access-token>
If-Match: tp1.7
Idempotency-Key: 9f1c2a3b-4d5e-4f60-8a7b-1c2d3e4f5a6b
Content-Type: application/json
```

```json
{
  "bank": { "name": "Example Co-operative Bank", "bankTypeId": "7ed1b478-f3d8-466f-9216-3e10eaa36001", "registrationNumber": "UCB/MH/2001/0042", "headOfficeLocation": "Pune", "website": "https://www.example-bank.example" },
  "address": { "stateId": "7ed1b478-f3d8-466f-9216-3e10eaa37001", "streetAddress": "12 Example Road", "city": "Pune", "district": "Pune", "pinCode": "411001" },
  "organisation": { "branchCount": 30, "employeeCount": 340 },
  "primaryContact": { "name": "Rajesh Example", "designation": "CEO", "email": "rajesh@bank.example", "countryCode": "+91", "mobileNumber": "9876543210" },
  "sales": { "leadSourceId": "7ed1b478-f3d8-466f-9216-3e10eaa3b001", "leadRating": "WARM" }
}
```

## 6\. Business rules and processing

Order of checks (as built, review ruling R2): route quota 429/4108, then 403/2008 (entry permission) and 403/2009 (fresh MFA), all in ClientCommandEntryGuard before the body is read; then 404/4125 (unknown or PROSPECT bank), the Super Admin path (403/2008), 409/4126 (INACTIVE) and the If-Match header (428/4104 when missing, 400/0001 when malformed or repeated), all in the same guard; then the body (400/0001); then, under the locks, the references (422/4012, 503/4016) and the stale comparison 412/4105 under the prospect gate, and the registration number 409/4102 (re-validated under the lock). Two consequences: 412/4105 is compared under the prospect gate and so after a body error, because a replayed Idempotency-Key must answer before its consumed If-Match is examined; and the references are resolved (under the catalogue gate) before the If-Match comparison, so the earlier nominal order (4105 before the references) is not reachable under the canonical lock order. Mapping of the TENANT\_LIFECYCLE\_PORT.reviseClient result: NOT\_FOUND or current PROSPECT is 404/4125, current INACTIVE is 409/4126, STALE (the tenant row version changed after the If-Match check, a race) is 412/4105, NO\_CHANGE is the no-op below. An unreadable Tenant Management or Identity dependency is the typed UNAVAILABLE result and answers 503/4107 (Sales CRM); an Authorization outage answers 503/2020. Nothing is written when a refusal or UNAVAILABLE is returned.

Registration number (A27, D19): the canonical form is trim, NFC, uppercase, NFC again. A changed number reserves the new canonical value in the same unit of work (reservation lock tenants:registration:<sha256 of the canonical form>, canonical step 11); the bank's own row is excluded from the holders and the rule is applied to every other holder: any ACTIVE or INACTIVE bank, and any archived prospect, always holds its number, and a PROSPECT bank holds it unless its prospect is REJECTED or WITHDRAWN; otherwise 409/4102. The check is re-run under the lock, never trusted from an earlier read. The old number is released implicitly by the update (no tombstone). Re-submitting the same number is a no-op; clearing it (null) is refused 400/0001 for a live client; setting one where none existed is allowed.

Bank type (A27) and retained references (review ruling R3, extends A27): a reference the submission leaves UNCHANGED from the stored client (bank type, state, core banking solution, lead source) is accepted even if that catalogue entry has since been deactivated, so a reference-data clean-up never blocks an unrelated edit (a phone number, say). A CHANGED value must be an existing catalogue entry that is ACTIVE (resolveSubmissionMetadata, under the metadata catalogue gate taken Shared; 422/4012 otherwise). A bank-type change never changes the tier (the tier scheme is global, with branch ranges only); the tier is recomputed only when the branch count changes, from the scheme that is ACTIVE at that moment (a changed branch count may move the bank to a newer scheme version). tenant\_bank\_projection joins the type live, so every reader shows the new type immediately. The effect of a tier change on the subscription amount is not built here (downstream concern for the later subscription work).

The service reuses Edit Prospect's building blocks (resolveSubmissionMetadata, applySecondaryContact, prospectVersion, contact and note writers). The bank part is written only through TENANT\_LIFECYCLE\_PORT.reviseClient (ACTIVE rows only); contacts, lead source, rating and note are Sales CRM tables. PATCH writes nothing and audits nothing when no field changed: a no-op returns the current state and the current ETag.

## 7\. Response DTO and field semantics

HTTP 200: the Get Client Details shape (3.5.11.30, including organisation, location, contacts as disclosed to the caller, hrAdmin, relationship, contactsMasked and allowedActions) with the fresh ETag header. A Super Admin always gets full contacts, so contactsMasked is false.

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa34001",
    "tenantCode": "TEN-1001",
    "bankName": "Example Co-operative Bank",
    "status": "ACTIVE",
    "organisation": { "branchCount": 30, "tier": { "code": "TIER_2", "name": "Tier 2" }, "...": "as 3.5.11.30" },
    "contactsMasked": false,
    "allowedActions": ["EDIT", "DEACTIVATE"]
  }
}
```

Response header: ETag: "tp1.8". The example shows the fields that change; the full body is the 3.5.11.30 shape.

## 9\. Concurrency, transaction and replay

READ COMMITTED SQL unit of work, no NOLOCK, no provider I/O under a lock. One request, one unit of work, one If-Match. Lock order (A22, canonical order): actor gate (user security gates, step 2, if the Super Admin check takes one), tenants:lifecycle (3), tenants:metadata-catalogue Shared (5), sales-crm:prospect gate (10), tenants:registration reservation (11). The tp1. version is a conditional write (the bank part is one UPDATE conditional on organisation\_status ACTIVE and the bank row version). Replay: the Idempotency-Key ledger answers before the consumed If-Match is examined; as built the answer is the client's current details with its current ETag, not the stored first result (the receipt holds only the tenant id).

## 10\. Error contract

| appCode | HTTP | Exact message |
| --- | --- | --- |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed (unknown field, tier input, clearing the registration number, proposedOwnerUserId set) |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2009 | 403 | Recent MFA assurance required |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4002 | 403 | Access to this organisation is currently disabled. |
| 4012 | 422 | Reference data is not eligible |
| 4016 | 503 | Tenant Management temporarily unavailable |
| 4102 | 409 | Bank registration number already exists |
| 4104 | 428 | Required Sales CRM request precondition is missing (If-Match or Idempotency-Key) |
| 4105 | 412 | Prospect state changed; refresh and retry |
| 4107 | 503 | Sales CRM temporarily unavailable (including the Identity or Tenant Management port's UNAVAILABLE) |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4109 | 409 | Sales CRM idempotency key conflicts with an earlier request |
| 4125 | 404 | Client not found |
| 4126 | 409 | This client is not active |

## 11\. Error JSON examples

### HTTP 412 / 4105

```json
{
  "httpStatus": 412,
  "httpError": "Precondition Failed",
  "appCode": "4105",
  "message": "Prospect state changed; refresh and retry",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 4102

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4102",
  "message": "Bank registration number already exists",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Sales CRM mutation budget: 60 per IP and 20 per actor, per route per 60-second window (SALES\_CRM\_MUTATION\_RATE\_LIMIT\_PER\_IP, \_PER\_USER, SALES\_CRM\_RATE\_LIMIT\_WINDOW\_SECONDS); over budget is 429/4108 with Retry-After. Body at most 32 KiB: a larger body is refused with 413/0003 before the body is parsed and before authentication (ROUTE\_BODY\_LIMITS, review ruling R5). A limiter failure is the owning module's 503, never an allow (Sales CRM 503/4107).

## 13\. Audit, notification and PII

Same transaction: Sales CRM CLIENT\_UPDATED (resource type SALES\_CLIENT, resource id the tenant id) and Tenant Management BANK\_UPDATED (resource TENANT; metadata tenantId, tenantCode and changedFieldCount), each with changes\[\] carrying the changed field names. For two fields the entry also carries the values (PO answer of 2026-11-01, A27, D20): registrationNumber (before and after, the canonical trimmed, NFC, upper-case stored forms) and bankTypeId (the old and new catalogue ids). Every other changed field is a field name only, with before: null and after: null (the audit contract requires both keys), and no contact, name, email, phone or address value is ever recorded. As built, the PIN code field is named postalCode in changes\[\] because the audit content policy refuses any field named like a PIN. The registration number is a business identifier, not personal data and not a secret, so it is recorded only in the audit change set; it never appears in a log line. The CLIENT\_UPDATED metadata stays ids and counts only (tenantId, tenantCode, prospectId, changedFieldCount). An auditor holding an old number cannot find the bank by it in Active Clients search (search covers bank name, Bank ID and city), so the audit event is the link. None for a no-op. Refusals (review ruling R4): ONE event type, CLIENT\_COMMAND\_REFUSED (resource SALES\_CLIENT), with result DENIED or FAILED and a reason from this route's subset of CLIENT\_NOT\_ACTIVE, REGISTRATION\_NUMBER\_TAKEN and PATH\_NOT\_ALLOWED (a non-Super Admin path); a missing permission or MFA is audited by Authorization and not repeated. Log: none on success. No notification.

## 14\. Frontend behaviour

Open the editor only when allowedActions contains EDIT. Prefill from Get Client Details (a Super Admin sees full contacts), send its ETag as If-Match and a new Idempotency-Key per submission. Show a confirmation before a changed registration number or bank type is submitted (PO guard). Do not show a Tier field; show the tier returned after the save. On 4105 reload and retry; on 4102 show the number as already used; on 4126 show the client as archived.

## 15\. Acceptance tests

Super Admin edits every field group; any other role 403/2008; stale MFA 403/2009; stale If-Match 412/4105; missing If-Match or key 428/4104; replay returns the original result; no-op writes and audits nothing and returns the current ETag; changed registration number reserved under the lock, a number held by another bank (ACTIVE, INACTIVE, archived prospect, live PROSPECT) 409/4102, a REJECTED or WITHDRAWN holder allowed, own number resubmitted allowed, null refused 400/0001, number set where none existed allowed; bank type must be ACTIVE (422/4012) and the current type is always allowed; a bank-type change leaves the tier, a branch-count change recomputes it; Tier input and unknown fields 400/0001; proposedOwnerUserId set 400/0001; INACTIVE 409/4126; PROSPECT or unknown 404/4125; secondary contact absent, object and null; audit changes\[\] lists the changed field names, with before and after for registrationNumber and bankTypeId only, and no contact, name or address value; the registration number is absent from every captured log line; two concurrent edits with one If-Match leave one success; rate limit 429/4108.

## 16\. Release dependencies and references

Depends on TENANT\_LIFECYCLE\_PORT.reviseClient (3.5.4.I1), Get Client Details (3.5.11.30), the reservation lock rules of Tenant Management and the permission SALES\_CRM.CLIENT.UPDATE. Decision record docs/decisions/2026-11-01-active-clients.md (A18, A22, A26, A27, D4, D19, D20, D23), ADR-0065. Siblings: 3.5.11.30, 3.5.11.34, 3.5.11.35.

## Change note

2026-11-01: page created from the approved design (registration number and bank type editable by Super Admin; tier derived from the branch count); not built. 2026-11-01 (PO answer): the audit change set records before and after for registrationNumber and bankTypeId; the former open question on recording the registration number is closed. 2026-11-01 (PO rulings A30 to A32): the 4002 message is "Access to this organisation is currently disabled." (no tenant id, no state name); the sales section is optional but, when sent, leadSourceId and leadRating are required and notes is optional (as Edit Prospect); the mobile number is a calling code plus a national number sent as separate fields (countryCode, mobileNumber) and validated by normalizePhoneNumber, with no assumed country and no +91 prefix (400/0001 for a missing or wrong calling code), while the office phone stays one trimmed free-text field officePhone of at most 25 characters as Add Prospect, with no calling-code handling (corrects an earlier wording of A32 that applied the calling-code rule to the office phone). 2026-11-01: lock-order step numbers aligned to the canonical order.

**2026-11-01 (built):** the route is built (commit 75d900b; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed). Review rulings built in: R2 (order of the checks), R3 (unchanged references retained), R4 (single CLIENT\_COMMAND\_REFUSED event), R5 (413/0003). Built notes: a replay answers the current details; audit field postalCode; before/after null for names-only entries; a submitted registration number is always reserved and re-read under the lock with the client's own row excluded, even when unchanged. Section 17 records the implementation.

## 17\. Implementation notes (built 2026-11-01)

- Controller: ActiveClientsController.editClient (src/modules/sales-crm/api/active-clients.controller.ts), PATCH /api/v1/sales/clients/:tenantId, 200, request DTO api/dto/edit-client-request.dto.ts. Guard: ClientCommandEntryGuard with editChecks (api/client-command-entry.guard.ts). Service: ClientEditService (application/client-edit.service.ts) with the pure canonical form in domain/client-edit.ts; bank part through TENANT\_LIFECYCLE\_PORT.reviseClient (3.5.4.I1; domain planClientRevision in src/modules/tenants/domain/client-revision.ts).

- Mobile = countryCode + mobileNumber through the shared normalizer; the backend never prefixes +91. officePhone is free text of at most 25 characters. The sales section is optional; when sent, leadSourceId and leadRating are both required and the note, if any, is appended (notes are append-only and Get Client Details never returns them).

- A cleared registration number (null) is 400/0001 only when the client has one.

- Audit of refusals: CLIENT\_COMMAND\_REFUSED, resource SALES\_CLIENT, result DENIED or FAILED, closed reason list for the client commands: CLIENT\_NOT\_ACTIVE, CLIENT\_NOT\_INACTIVE, HR\_ADMIN\_ALREADY\_INVITED, HR\_ADMIN\_INVITATION\_NOT\_RESENDABLE, HR\_ADMIN\_EMAIL\_UNAVAILABLE, RESEND\_COOLDOWN, RESEND\_LIMIT, REGISTRATION\_NUMBER\_TAKEN, PATH\_NOT\_ALLOWED. A refusal raised in the guard is offered to the audit there (the route's interceptor cannot see a guard), so it is audited once.
