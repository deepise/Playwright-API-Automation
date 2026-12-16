---
pageId: "117834119"
title: "3.7.7.6. Approval Requested Template"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-31T21:05:50.168Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117834119/3.7.7.6.+Approval+Requested+Template"
parentId: "99483650"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap","3.7.7. Notification Template Data Seeder"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.7.6. Approval Requested Template

**Approved review-template contract — 18 October 2026; wording made generic by My Page on 2026-11-01. Seeded in the repository (local branch feat/my-page); local validation only, GitHub CI, deployed seeding and provider delivery unverified.** This fills the documented template gap for an already seeded type; it does not add a notification type/channel mapping.

## 1\. Logical identity and seed records

Type APPROVAL\_REQUESTED; locale en-IN; ACTIVE; three records EMAIL/HTML, PUSH/TEXT and IN\_APP/TEXT. short\_body\_template=NULL. Use existing type/channel IDs and template logical uniqueness (type channel,locale). Preserve operationally deactivated or administrator-managed templates on ordinary reruns; use the existing versioned seed update policy.

## 2\. Subject/title

Approval requested (EMAIL subject, PUSH title and IN\_APP title).

## 3\. EMAIL body — complete source

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Approval requested</title>
  </head>
  <body>
    <main>
      <img src="{{logoUrl}}" alt="InsightBox" width="160" />
      <h1>Approval requested</h1>
      <p>A request requires your review.</p>
      <p>Request reference: {{requestId}}</p>
      <p>
        Sign in to InsightBox and open Sales Pipeline → Pending Approval. Review the current
        submitted details before deciding.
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
A request requires your review. Request reference: {{requestId}}. Open InsightBox to view the current request.
```

## 5\. Placeholder ownership

Only producer business variable: requestId (approval UUID). EMAIL rendering placeholders: requestId,logoUrl,appUrl,supportEmail,companyAddress,currentYear. PUSH/IN\_APP: requestId only. Notifications supplies branding/runtime values through existing configuration. No recipient name/email, bank name, note, reason, token or secret variable is required. Safely HTML-encode text and validate/attribute-encode appUrl/logoUrl. APP\_URL is the existing frontend root; do not invent an unapproved deep-link route.

## 6\. Recipient and security

REQUESTED goes only to the currently assigned eligible reviewer; APPROVED/REJECTED goes to the maker. For a TARGET\_REASSIGNMENT request the REQUESTED notice is not this type: the relay sends TARGET\_REASSIGNMENT\_REQUESTED instead (3.7.7.16), while APPROVED and REJECTED keep their types. Notifications does not grant reviewer authority. Recheck routing before REQUESTED dispatch and suppress obsolete requests. Optional PUSH with no device follows existing suppression rules. Do not include rejection notes or bank contact data in push/email payloads.

## 7\. Delivery and configuration failures

All active enabled channels require their active en-IN/fallback templates before the relay is enabled. Missing/inactive template is a configuration fault, not feature-disabled and not fake success. If detected before acceptance, dead-letter the outbox effect with sanitized configuration code and alert; otherwise the Notifications-owned delivery failure/monitoring applies. Actual Notifications-disabled returns the existing hold-for-one-hour behaviour. Transient infrastructure errors retry. Business approval remains committed; after repair an explicitly controlled replay uses the same notification idempotency key.

## 8\. Tests and release gates

Seed all three logical records; render each with requestId and existing runtime context; assert no unresolved placeholders, unsafe URL substitution or sensitive notes. Test feature-disabled versus missing template versus transient failure, obsolete reviewer, no push device and idempotent dispatch. Do not enable the relay until template readiness passes. Local, CI and deployed seeding are separate evidence.

## Change note (2026-11-01, My Page)

The title, email lead, PUSH and IN\_APP texts now say "request" instead of "prospect submission" (PO ruling C18, docs/decisions/2026-10-31-my-page.md). The email's instruction line still names Sales Pipeline and Pending Approval and has not yet been made type-neutral in the repository; this page records the seeded text as it is.
