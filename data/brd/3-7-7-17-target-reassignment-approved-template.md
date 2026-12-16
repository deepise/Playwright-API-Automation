---
pageId: "138379573"
title: "3.7.7.17. Target Reassignment Approved Template"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-31T21:58:18.996Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138379573/3.7.7.17.+Target+Reassignment+Approved+Template"
parentId: "99483650"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap","3.7.7. Notification Template Data Seeder"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.7.17. Target Reassignment Approved Template

**Approved — My Page release, PO decision and clarification C27 of 2026-11-01 (docs/decisions/2026-10-31-my-page.md; ADR-0064 addendum). Implemented on local branch feat/my-page; local validation only. GitHub CI, deployed seeding and real-provider delivery are unverified.**

## 1\. Template Identity

| Field | Value |
| --- | --- |
| Notification Type | `TARGET_REASSIGNMENT_APPROVED` (Target Reassignment Approved) |
| Channels | `EMAIL`, `PUSH` and `IN_APP` (all optional defaults, not mandatory, like APPROVAL\_APPROVED) |
| Locale | `en-IN` |
| Status | `ACTIVE` |
| Category / priority | OPERATIONAL; default NORMAL, maximum NORMAL |
| Mandatory Notification | No |
| External recipients | No (`allows_external_recipients = 0`); the recipient is the requester, a platform user |
| Requested by | Approvals (module relay) |
| Schedulable / Broadcast | No / No |

## 2\. Final Seed Records

| `notification_type_code` | `channel` | `locale` | `subject_template` | `content_format` | `status` |
| --- | --- | --- | --- | --- | --- |
| `TARGET_REASSIGNMENT_APPROVED` | `EMAIL` | `en-IN` | `Reassignment approved: {{bankName}}` | `HTML` | `ACTIVE` |
| `TARGET_REASSIGNMENT_APPROVED` | `PUSH` | `en-IN` | `Reassignment approved: {{bankName}}` | `TEXT` | `ACTIVE` |
| `TARGET_REASSIGNMENT_APPROVED` | `IN_APP` | `en-IN` | `Reassignment approved: {{bankName}}` | `TEXT` | `ACTIVE` |

Three rows are created in `notification_templates`; no short body.

## 3\. Purpose

Tells the requester that a target reassignment request was approved and the target has a new owner. Approvals' notification relay sends it, instead of APPROVAL\_APPROVED, for the APPROVED effect of a TARGET\_REASSIGNMENT request, with the same idempotency key (`approvals:outbox:<outboxId>`) and retry behaviour. APPROVAL\_APPROVED (3.7.7.7) keeps serving prospect approvals. The wording is deliberately its own so it can be redesigned independently.

## 4\. Subject / Title

EMAIL subject, PUSH and IN\_APP title: `Reassignment approved: {{bankName}}`

## 5\. Business Placeholders (built from facts)

- `bankName`: the bank of the target's prospect.

- `proposedName`: the new assignee, who now owns the target.

- `requestReference`: `R-` followed by the first six hex digits of the approval request id, upper case.

## 6\. Template-Specific Placeholders

EMAIL (8 declared): bankName, proposedName, requestReference, logoUrl, appUrl, supportEmail, companyAddress, currentYear. PUSH and IN\_APP (3 declared each): bankName, proposedName, requestReference.

## 7\. Placeholder Ownership

- Sales CRM, through `TARGET_REASSIGNMENT_SUBJECT_PORT.readSubjects`: the bank and the proposed assignee's name (Approvals never joins Sales CRM tables).

- Approvals: `requestReference` and the assembly of the variables (`ApprovalTargetNotificationVariables.buildOutcome`).

- Notification runtime configuration: appUrl, supportEmail, logoUrl, companyAddress; rendering: currentYear.

## 8\. Approved Template Content

Source-controlled paths: `src/modules/notifications/seed/templates/target-reassignment-approved/{email/en-IN.html, push/en-IN.txt, in-app/en-IN.txt}`; none carries a header or descriptive comment because template content ships verbatim. The email uses the shared approval layout (logo, heading, body, reference, sign-in line, Open InsightBox link, platform notice, support line, footer). Wording: "Your reassignment request for {{bankName}} was approved. {{proposedName}} now owns the target."; "Request reference: {{requestReference}}"; "Sign in to InsightBox to see the current status." The PUSH and IN\_APP text is: "Your reassignment request for {{bankName}} was approved. {{proposedName}} now owns the target. Request reference: {{requestReference}}. Open InsightBox to see the current status."

## 9\. Validation and Failure Rules

- The parent type and its three type-channel mappings (EMAIL, PUSH, IN\_APP) exist and are ACTIVE; expected templates for the type = 3.

- The placeholders extracted from each subject and body equal that row's declared set.

- A request for which Sales CRM holds no stored detail is dead-lettered by the relay with the code TARGET\_FACTS\_MISSING; a failed facts read is transient and retries. A missing or inactive template is a configuration fault (alert and dead-letter).

## 10\. Security Considerations

- The message grants no permission and does not confirm the current state; access and actions are checked when the requester signs in.

- It carries the bank name and the new assignee's name, no contact data, token, secret or decision note (the note is read in the app). Text placeholders are HTML-encoded.

## 11\. Final Locked Template Records

`TARGET_REASSIGNMENT_APPROVED / EMAIL / en-IN`, HTML; `/ PUSH / en-IN`, TEXT; `/ IN_APP / en-IN`, TEXT; all ACTIVE.

## Change note (2026-11-01, My Page C27)

New page. Replaces the earlier plan to make the shared APPROVAL\_APPROVED template type-neutral.
