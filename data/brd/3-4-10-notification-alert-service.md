---
pageId: "7110657"
title: "3.4.10. Notification / Alert Service"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-09-21T18:09:52.219Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/7110657/3.4.10.+Notification+Alert+Service"
parentId: "4259871"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.4. Platform Services"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.10. Notification / Alert Service

**Summary:** The platform's single channel for reaching users outside the app — email, web push notification.

### Purpose & Responsibilities

Centralizes outbound communication so every service that needs to notify a user goes through one consistent path, rather than each service sending email independently.

### Key Capabilities

| Capability | What it does |
| --- | --- |
| Email Notifications | Transactional and scheduled emails (password resets, export delivery, alerts) |
| Push Notifications | Web push notifications for key alerts. |

### Dependencies

Called by **Identity** (password reset), **Data Export** (scheduled reports), **Audit & Compliance** (suspicious activity alerts), **System Health** (degraded-status alerting).

### Azure Services Used

- **Azure Communication Services** — email

- **Azure Notification Hubs** — natural fit for push

### Data Owned

Notification templates, delivery logs and status.

### Notes

Notification service will send all communication and web push notifications to platform users.
