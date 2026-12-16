---
pageId: "117080096"
title: "3.3.4.3. User Management Secret Configuration"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-18T05:43:06.764Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117080096/3.3.4.3.+User+Management+Secret+Configuration"
parentId: "112623618"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.4. User Management Constants & Configuration"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.4.3. User Management Secret Configuration

**Table of Contents**

> **Info**
>
> Create-user and Department design approved on 2026-10-17

## 1\. Module-specific secrets

None introduced by this feature. Do not create department keys, department passwords, a duplicate invitation signing key or new mail provider credentials.

## 2\. Owning-module dependencies

| Capability | Secret owner | Handling |
| --- | --- | --- |
| SQL connection / service identity | Shared infrastructure | Existing environment credential or managed identity; no duplicate config |
| Invitation token/HMAC and identity protection | Identity | Consume Identity application contract; no key access by User Management |
| Email provider and encrypted notification variables | Notifications | Transaction-aware client; dispatch after commit |
| Audit PII encryption / identifier HMAC | Audit | Publish approved structured events through shared Audit port |

## 3\. Environments and access

Local follows existing local secret-store/.env policy. Cloud environments use their existing Key Vault and managed identities. This page contains secret names/ownership only, never secret values. No new deployment secret is needed.

## 4\. Privacy boundaries

Phone/name/email are personal data, not secrets to expose as configuration. They remain Identity-owned, projected only to authorized callers. Do not include contacts or raw invitation tokens in department events or generic metadata.

## Directory/team and profile-photo scope

No new secret is required for directory lists, KPI summaries or hierarchy traversal. Sales CRM provider credentials remain owned by Sales CRM and Azure access uses its existing approved mechanism. Profile upload/storage is future separate design; do not create a new Blob key/SAS secret merely to return avatar:null/initials.

## View/Edit/Deactivate secrets

None added. Unsigned SHA256 state fingerprints are validators,not signed authority tokens. Existing Identity assurance/signing and platform database/provider credentials remain owner-controlled. Restricted reason notes use SQL access controls/existing database encryption; do not add a raw note to secrets/logs/Audit. A future field-encryption or external-provider orchestration design must be reviewed separately; this publication does not provision such infrastructure.
