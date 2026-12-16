---
pageId: "138379351"
title: "3.7.7.16. Target Reassignment Requested Template"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-31T21:07:23.373Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138379351/3.7.7.16.+Target+Reassignment+Requested+Template"
parentId: "99483650"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap","3.7.7. Notification Template Data Seeder"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.7.16. Target Reassignment Requested Template

**Approved — My Page release, PO design and ruling C18 of 2026-10-31 (docs/decisions/2026-10-31-my-page.md; ADR-0064). Implemented on local branch feat/my-page; local validation only. GitHub CI, deployed seeding and real-provider delivery are unverified.**

## 1\. Template Identity

| Field | Value |
| --- | --- |
| Notification Type | `TARGET_REASSIGNMENT_REQUESTED` (Target Reassignment Requested) |
| Channels | `EMAIL` and `IN_APP` (both optional defaults, not mandatory; no PUSH) |
| Locale | `en-IN` |
| Status | `ACTIVE` |
| Category / priority | OPERATIONAL; default NORMAL, maximum HIGH |
| Mandatory Notification | No |
| External recipients | No (`allows_external_recipients = 0`); recipients are platform users only |
| Requested by | Approvals (module relay) |
| Schedulable | No |
| Broadcast | No |

## 2\. Final Seed Records

| `notification_type_code` | `channel` | `locale` | `subject_template` | `content_format` | `status` |
| --- | --- | --- | --- | --- | --- |
| `TARGET_REASSIGNMENT_REQUESTED` | `EMAIL` | `en-IN` | `Approval needed: reassignment of {{bankName}}` | `HTML` | `ACTIVE` |
| `TARGET_REASSIGNMENT_REQUESTED` | `IN_APP` | `en-IN` | `Approval needed: reassignment of {{bankName}}` | `TEXT` | `ACTIVE` |

Two rows are created in `notification_templates`. The EMAIL row also has a plain-text short body (section 8).

## 3\. Purpose

Tells the reviewer of an Approvals request that an Executive has asked for a target to be reassigned and needs a decision. Approvals' notification relay sends it, instead of APPROVAL\_REQUESTED, for the REQUESTED effect of a TARGET\_REASSIGNMENT request, with the same idempotency key (`approvals:outbox:<outboxId>`) and retry behaviour. The outcome notices to the requester keep the existing APPROVAL\_APPROVED and APPROVAL\_REJECTED types (3.7.7.7, 3.7.7.8).

## 4\. Subject / Title

EMAIL subject and IN\_APP title: `Approval needed: reassignment of {{bankName}}`

## 5\. Business Placeholders (built from facts)

- `requesterName`, `requesterPosition`: the target's current assignee, who is the requester while the request is pending.

- `proposedName`, `proposedPosition`: the proposed new assignee.

- `reason`: the requester's reason (1-500 characters).

- `bankName`; `bankLocation`: state, branch count and tier from the published bank projection, for example `Telangana · 6 branches · Tier 2`.

- `targetName`, `stageLabel`, `dueDate` (for example `28 Aug 2026`), `priorityLabel` (High, Medium or Low).

- `requestedAt` in India time (for example `29 Oct 2026, 11:42 AM`) and `requestReference` (`R-` followed by the first six hex digits of the approval request id, upper case).

## 6\. Template-Specific Placeholders

EMAIL (21 declared): recipientName, requesterName, requesterPosition, proposedName, proposedPosition, reason, bankName, bankLocation, targetName, stageLabel, dueDate, priorityLabel, requestedAt, requestReference, recipientEmail, appUrl, supportEmail, logoUrl, appVersion, currentYear, companyAddress.

IN\_APP (4 declared): requesterName, proposedName, bankName, requestReference.

## 7\. Placeholder Ownership

- Sales CRM, through `TARGET_REASSIGNMENT_SUBJECT_PORT.readSubjects`: the people, target, stage, due date, priority and bank facts (Approvals never joins Sales CRM tables).

- Approvals: `requestReference` and `requestedAt`, computed from the request itself, and the assembly of the variables.

- Recipient context (Notifications): recipientName (the reviewer) and recipientEmail.

- Notification runtime configuration: appUrl, supportEmail, logoUrl, companyAddress; rendering: appVersion, currentYear.

## 8\. Approved Template Content

Source-controlled paths: `src/modules/notifications/seed/templates/target-reassignment-requested/email/en-IN.html` (the PO's finished HTML design) and `target-reassignment-requested/in-app/en-IN.txt`; neither carries a header or descriptive comment because template content ships verbatim. The EMAIL short body (plain-text alternative) is declared in `system-notification-template-catalogue.ts`: "Hi {{recipientName}}"; "{{requesterName}} ({{requesterPosition}}) has asked to reassign {{bankName}} to {{proposedName}} ({{proposedPosition}})."; then the reason, bank and location, target, stage, due date, priority, requested time and reference lines; and "Open InsightBox to review: {{appUrl}}". The IN\_APP text is:

```text
{{requesterName}} has asked to reassign {{bankName}} to {{proposedName}}. Request reference: {{requestReference}}. Open InsightBox to review the request.
```

## 9\. Validation and Failure Rules

- The parent type and both type-channel mappings (EMAIL, IN\_APP) exist and are ACTIVE; expected templates for the type = 2.

- The placeholders extracted from each subject, body and short body equal that row's declared set.

- A TARGET\_REASSIGNMENT request for which Sales CRM holds no stored detail is dead-lettered by the relay with the code TARGET\_FACTS\_MISSING; a failed facts read is a transient failure and retries with the relay's backoff. A missing or inactive template is a configuration fault (alert and dead-letter), as for the other approval templates.

## 10\. Security Considerations

- The message grants no permission and does not confirm the current state; access and actions are checked when the reviewer signs in.

- It carries names, positions, the requester's reason and bank facts, but no contact data, token or secret. Text placeholders are HTML-encoded.

- The recipient is the assigned reviewer, a platform user; no external recipient is allowed for this type (6010 otherwise).

## 11\. Final Locked Template Records

`TARGET_REASSIGNMENT_REQUESTED / EMAIL / en-IN`, HTML, ACTIVE; `TARGET_REASSIGNMENT_REQUESTED / IN_APP / en-IN`, TEXT, ACTIVE.

## Change note (2026-11-01, My Page)

New page. Created with the My Page release; the HTML body is not reproduced here (see section 8).
