---
pageId: "117899562"
title: "3.4.14.2. Approvals Background Jobs"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-19T11:22:32.512Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117899562/3.4.14.2.+Approvals+Background+Jobs"
parentId: "118095937"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.14. Approvals Service"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.14.2. Approvals Background Jobs

**Approved design —** 2026-10-18

## 1\. Jobs required by this release

Only the approval notification outbox relay is new. Claims are bounded and leased, effects deduplicated by request/type/routing/recipient, reclaim expired leases, retry transient failures exponentially from60seconds capped1hour with deterministic bounded jitter; disabled feature holds1hour without consuming attempts; max-attempt/permanent failures dead-letter with sanitized code. No provider I/O under SQL locks.

## 2\. Explicitly absent automation

No automatic approval, rejection, reviewer reassignment, approval expiry, escalation, tenant provisioning, tier reclassification, target deadline extension or geographic owner assignment. No expiry time is invented; pending remains pending until an authorized explicit action. Future reminders/expiry require separate approved policy. Do not purge business history with idempotency cleanup.

## 3\. Operations and tests

Record job lag, attempts, dead-letter count and sanitized correlation IDs. Test lease race/crash recovery, duplicate dispatch, obsolete request routing, feature disable hold and transient retry separation where applicable. No raw note/contact logs.

## Template readiness and relay failure classification

The approval template pages now define EMAIL/PUSH/IN\_APP en-IN content for each existing APPROVAL\_\* type. Seed/validate every active required presentation before enabling relay. An actual feature-disabled error holds for3600seconds without consuming attempts. Missing/inactive template is configuration failure: alert and dead-letter the rejected effect; never mislabel it as disabled or silently drop it. If Notifications already accepted it, delivery-side failure remains owned/monitored there. Business approval stays committed. Controlled replay after repair retains the same logical idempotency key.

3.7.7.6. Approval Requested Template [[3.7.7.6. Approval Requested Template]] · 3.7.7.7. Approval Approved Template [[3.7.7.7. Approval Approved Template]] · 3.7.7.8. Approval Rejected Template [[3.7.7.8. Approval Rejected Template]]

Pin relay defaults: poll30seconds, batch50, lease120seconds, max8 transient attempts; exponential delay60seconds doubling to3600seconds, deterministic bounded jitter up to20%; disabled hold3600seconds. Use the published validated config keys where present; remaining fixed backoff values are module constants. Do not silently inherit unrelated relay behaviour.

## Obsolete-notice terminal classification

Obsolete pending-review notices use status DEAD\_LETTER with last\_error\_code SUPPRESSED\_OBSOLETE. This pair is intentional suppression, not a delivery/configuration failure: never retry, replay or raise a dead-letter alert for it; count it separately in suppression telemetry. Before dispatch, recheck request status and routing revision/recipient. Ordinary permanent configuration faults remain alertable/replayable dead letters. No new SUPPRESSED database status is introduced by this reconciliation.

## Worker enablement

Register/run the relay only when JOBS\_ENABLED AND APPROVAL\_NOTIFICATION\_RELAY\_ENABLED are true. The relay-specific switch defaults false; retained effects are processed after readiness is verified and it is enabled.
