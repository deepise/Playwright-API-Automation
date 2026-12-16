---
pageId: "118161492"
title: "3.3.13.3. Approvals Secret Configuration"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-18T12:53:00.665Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118161492/3.3.13.3.+Approvals+Secret+Configuration"
parentId: "117899477"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.13. Approvals Constants and Configuration"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.13.3. Approvals Secret Configuration

**Approved design —** 2026-10-18

## 1\. Secret inventory

No new application secret is required. Reuse the existing centrally managed DATABASE\_URL for platform SQL access and existing Audit/Notifications owning clients. Production credentials stay in Azure Key Vault under the existing managed-identity setup. Module services receive owning ports, not raw secrets from another module.

## 2\. Explicit exclusions

No preview/approval signing key, CBS vendor credential, bank login credential, geographic API key or contact password is introduced. Strong ETags are hashes of server state, not bearer authority. Public metadata and commercial tiers are non-secret SQL data. Never store banking credentials in notes.

## 3\. Handling and tests

Contact data/review notes are confidential under SQL platform encryption and scoped access; exclude them from logs/Audit generic payloads. Existing key-rotation and provider configuration remain owned by their modules. Verify secret absence from DTOs, Swagger examples, errors, request logs and notification variables.
