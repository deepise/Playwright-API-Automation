---
pageId: "117964914"
title: "3.3.13.1. Approvals Code Constants"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-10-31T22:00:03.741Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117964914/3.3.13.1.+Approvals+Code+Constants"
parentId: "117899477"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.13. Approvals Constants and Configuration"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.13.1. Approvals Code Constants

**Approved design —** 2026-10-18

## 1\. Closed vocabulary

| Constant | Meaning/values |
| --- | --- |
| APPROVAL\_REQUEST\_TYPE | PROSPECT\_CREATE, TARGET\_REASSIGNMENT (My Page, M9); closed registered adapters |
| APPROVAL\_STATUS | PENDING, APPROVED, REJECTED, CANCELLED |
| APPROVAL\_REJECTION\_REASON | INVALID\_DETAILS, DUPLICATE\_BANK, OUTSIDE\_BUSINESS\_SCOPE, OTHER |
| APPROVAL\_ROUTING\_REASON | INITIAL\_ROUTING, HIERARCHY\_CHANGED, APPROVER\_INELIGIBLE |
| OUTBOX\_STATUS | PENDING, PROCESSING, DELIVERED, DEAD\_LETTER |
| AUDIT\_SOURCE | approvals; category APPROVAL |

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
| 5001 | 404 | Approval request not found |
| 5002 | 409 | Approval request is already decided |
| 5003 | 403 | Self-review is not permitted |
| 5010 | 428 | Required Approval request precondition is missing |
| 5011 | 412 | Approval state changed; refresh and retry |
| 5012 | 409 | Approval routing changed; reassign before deciding |
| 5013 | 503 | Approvals temporarily unavailable |
| 5014 | 429 | Approval rate limit exceeded |
| 5015 | 409 | Approval idempotency key conflicts with an earlier request |
| 5016 | 409 | This approval request type cannot be approved in bulk |

**5016** (ApprovalRequestTypeNotBulkApprovableException, allocated 2026-10-31, My Page): Bulk Approve (3.5.12.6) named a TARGET\_REASSIGNMENT request, which is approved one at a time; the item is reported in `skipped` and nothing about it changes. It is a per-item outcome only, never the call's status. Approvals also raises Sales CRM's 4115 (same code, status and message) and 4106 when it approves a reassignment that can no longer apply; the request then stays PENDING. Source: docs/blueprint/error-codes.md. Implemented on local branch feat/my-page (2026-11-01); local validation only, GitHub CI and deployment unverified.

## 3\. Validation and limits

UUID selectors; repeated/unknown queries/body fields rejected400/0001. Canonical tenant registration trim/NFC/uppercase retaining punctuation; literal escaped search, no wildcard semantics. Header names use shared constants. Lead ratings are code constants, not editable seed rows. Labels/mappings are metadata, not env variables.

## 4\. Audit transitions

Tenant: BANK\_PROSPECT\_IDENTITY\_CREATED, REFERENCE\_ENTRY\_CREATED/UPDATED/ACTIVATED/DEACTIVATED, TIER\_SCHEME\_PUBLISHED (source tenants/category TENANT\_MANAGEMENT). CRM: PROSPECT\_SUBMITTED, PROSPECT\_ACCEPTED, PROSPECT\_REJECTED, PROSPECT\_WITHDRAWN, PROSPECT\_RESUBMITTED, PROSPECT\_ARCHIVED/RESTORED, PROSPECT\_OWNER\_ASSIGNED (sales-crm/SALES\_CRM). Approvals: APPROVAL\_REQUESTED/APPROVED/REJECTED/CANCELLED/REASSIGNED (approvals/APPROVAL). Resource types TENANT, SALES\_PROSPECT, APPROVAL\_REQUEST, REFERENCE\_ENTRY, BANK\_TIER\_SCHEME. Only actual transitions emit; no-op/replay does not. Register publisher and read projection before exposure; safe metadata IDs/revision/status/reasonCode only, never notes/contacts.

## Withdrawal and routing constants

APPROVAL\_CANCEL\_REASON.SUBMITTER\_WITHDRAWAL is the approved cancel reason; SUPERSEDED\_BY\_EDIT is the cancel reason when a submitter edits a pending submission (2026-10-30); TARGET\_CHANGED (My Page, C14) is the cancel reason of a TARGET\_REASSIGNMENT request whose target closed, completed, reopened, moved or was reassigned. Rejection always requires both a reasonCode and reviewNote; OTHER does not make other rejection notes optional. routing\_revision remains INT and ancestry\_fingerprint is separate.5001 central public message is Approval request not found with no echoed ID.

## Notification type mapping of the outbox effects

Each outbox effect (REQUESTED, APPROVED, REJECTED) is relayed as the Notifications type of the same meaning: APPROVAL\_REQUESTED, APPROVAL\_APPROVED, APPROVAL\_REJECTED (APPROVAL\_OUTBOX\_NOTIFICATION\_TYPE). My Page adds one substitution, the constant TARGET\_REASSIGNMENT\_REQUESTED\_NOTIFICATION\_TYPE = 'TARGET\_REASSIGNMENT\_REQUESTED': the REQUESTED effect of a TARGET\_REASSIGNMENT request is relayed as that type instead of APPROVAL\_REQUESTED, with the same idempotency key (approvals:outbox:<outboxId>) and retry behaviour; APPROVED and REJECTED keep their types. The strings are literals because the Approvals domain layer may not import Notifications. A TARGET\_REASSIGNMENT request for which Sales CRM holds no stored detail is dead-lettered with the relay code TARGET\_FACTS\_MISSING; a failed facts read is transient and retries.

## Obsolete-notice terminal classification

Obsolete pending-review notices use status DEAD\_LETTER with last\_error\_code SUPPRESSED\_OBSOLETE. This pair is intentional suppression, not a delivery/configuration failure: never retry, replay or raise a dead-letter alert for it; count it separately in suppression telemetry. Before dispatch, recheck request status and routing revision/recipient. Ordinary permanent configuration faults remain alertable/replayable dead letters. No new SUPPRESSED database status is introduced by this reconciliation.

## Audit resource mapping and projection reconciliation

| Registered producer | Event family | resourceType |
| --- | --- | --- |
| tenants | BANK\_PROSPECT\_IDENTITY\_CREATED | TENANT |
| tenants | REFERENCE\_ENTRY\_CREATED / UPDATED / ACTIVATED / DEACTIVATED | REFERENCE\_ENTRY |
| tenants | TIER\_SCHEME\_PUBLISHED | BANK\_TIER\_SCHEME |
| sales-crm | PROSPECT\_SUBMITTED / ACCEPTED / REJECTED / WITHDRAWN / RESUBMITTED / ARCHIVED / RESTORED / OWNER\_ASSIGNED | SALES\_PROSPECT |
| approvals | APPROVAL\_REQUESTED / APPROVED / REJECTED / CANCELLED / REASSIGNED | APPROVAL\_REQUEST |

Expand slash-separated suffixes using the full event prefix shown. Emit only actual implemented transitions. Metadata may contain only explicitly registered safe IDs, state/reason codes, revisions and counts; never free-text notes, contact values or request bodies. The exact per-event key allow-list must be copied and checked against audit-metadata-projection.ts and publisher validation before final acceptance. That source file was not supplied with this report, so no code-derived key table is asserted by this publication. Unknown keys remain undisclosed; do not relax central Audit validation.

## Change note (2026-11-01, My Page)

Added TARGET\_REASSIGNMENT to APPROVAL\_REQUEST\_TYPE, the cancel reasons SUPERSEDED\_BY\_EDIT and TARGET\_CHANGED, and the notification type substitution for the REQUESTED effect; the 5016 entry above was added the same day. Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified.

## Change note (2026-11-01, My Page C27)

For a TARGET\_REASSIGNMENT request the relay's Notifications types are TARGET\_REASSIGNMENT\_REQUESTED, TARGET\_REASSIGNMENT\_APPROVED and TARGET\_REASSIGNMENT\_REJECTED (literals in the Approvals domain, which may not import Notifications; the constant TARGET\_REASSIGNMENT\_REQUESTED\_NOTIFICATION\_TYPE is unchanged and the other two are declared in the relay). APPROVAL\_OUTBOX\_NOTIFICATION\_TYPE (APPROVAL\_REQUESTED, APPROVAL\_APPROVED, APPROVAL\_REJECTED) is unchanged and still applies to every other request type. Implemented on local branch feat/my-page; local validation only.
