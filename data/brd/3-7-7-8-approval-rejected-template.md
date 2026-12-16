---
pageId: "117899705"
title: "3.7.7.8. Approval Rejected Template"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-31T21:59:06.868Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117899705/3.7.7.8.+Approval+Rejected+Template"
parentId: "99483650"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap","3.7.7. Notification Template Data Seeder"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.7.8. Approval Rejected Template

**Approved review-template contract — 18 October 2026; prospect wording restored on 2026-11-01 (My Page C27). Seeded in the repository (local branch feat/my-page); local validation only, GitHub CI, deployed seeding and provider delivery unverified.** This fills the documented template gap for an already seeded type; it does not add a notification type/channel mapping.

## 1\. Logical identity and seed records

Type APPROVAL\_REJECTED; locale en-IN; ACTIVE; three records EMAIL/HTML, PUSH/TEXT and IN\_APP/TEXT. short\_body\_template=NULL. Use existing type/channel IDs and template logical uniqueness (type channel,locale). Preserve operationally deactivated or administrator-managed templates on ordinary reruns; use the existing versioned seed update policy.

## 2\. Subject/title

Prospect submission requires correction (EMAIL subject, PUSH title and IN\_APP title).

## 3\. EMAIL body — complete source

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Prospect submission requires correction</title>
  </head>
  <body>
    <main>
      <img src="{{logoUrl}}" alt="InsightBox" width="160" />
      <h1>Prospect submission requires correction</h1>
      <p>Your prospect submission was rejected.</p>
      <p>Request reference: {{requestId}}</p>
      <p>
        Sign in to InsightBox to view the decision and any permitted review notes. Correct and
        resubmit through the prospect workflow.
      </p>
      <p><a href="{{appUrl}}">Open InsightBox</a></p>
      <p>
        This message does not grant permission or confirm the current state. Access and actions are
        checked when you sign in.
      </p>
      <p>For help, contact {{supportEmail}}.</p>
    </main>
    <footer>
      <p>{{companyAddress}}</p>
      <p>© {{currentYear}} InsightBox</p>
    </footer>
  </body>
</html>
```

## 4\. PUSH and IN\_APP bodies

```text
Your prospect submission was rejected. Request reference: {{requestId}}. Open InsightBox to view the current request.
```

## 5\. Placeholder ownership

Only producer business variable: requestId (approval UUID). EMAIL rendering placeholders: requestId,logoUrl,appUrl,supportEmail,companyAddress,currentYear. PUSH/IN\_APP: requestId only. Notifications supplies branding/runtime values through existing configuration. No recipient name/email, bank name, note, reason, token or secret variable is required. Safely HTML-encode text and validate/attribute-encode appUrl/logoUrl. APP\_URL is the existing frontend root; do not invent an unapproved deep-link route.

## 6\. Recipient and security

REQUESTED goes only to the currently assigned eligible reviewer; APPROVED/REJECTED goes to the maker. This type serves prospect approvals only: the maker's outcome notice for a rejected TARGET\_REASSIGNMENT request is TARGET\_REASSIGNMENT\_REJECTED (3.7.7.18), and the reviewer's REQUESTED notice for that request type is TARGET\_REASSIGNMENT\_REQUESTED (3.7.7.16). Notifications does not grant reviewer authority. Recheck routing before REQUESTED dispatch and suppress obsolete requests. Optional PUSH with no device follows existing suppression rules. Do not include rejection notes or bank contact data in push/email payloads.

## 7\. Delivery and configuration failures

All active enabled channels require their active en-IN/fallback templates before the relay is enabled. Missing/inactive template is a configuration fault, not feature-disabled and not fake success. If detected before acceptance, dead-letter the outbox effect with sanitized configuration code and alert; otherwise the Notifications-owned delivery failure/monitoring applies. Actual Notifications-disabled returns the existing hold-for-one-hour behaviour. Transient infrastructure errors retry. Business approval remains committed; after repair an explicitly controlled replay uses the same notification idempotency key.

## 8\. Tests and release gates

Seed all three logical records; render each with requestId and existing runtime context; assert no unresolved placeholders, unsafe URL substitution or sensitive notes. Test feature-disabled versus missing template versus transient failure, obsolete reviewer, no push device and idempotent dispatch. Do not enable the relay until template readiness passes. Local, CI and deployed seeding are separate evidence.

## Change note (2026-11-01, My Page)

Supersedes the change note of the same date above. The 2026-11-01 attempt to make this template type-neutral was withdrawn by the PO (My Page C27, docs/decisions/2026-10-31-my-page.md): the subject, email, PUSH and IN\_APP wording above is the prospect wording of 18 October 2026, and a target reassignment request now has its own approved template, 3.7.7.18 Target Reassignment Rejected Template (type TARGET\_REASSIGNMENT\_REJECTED).
