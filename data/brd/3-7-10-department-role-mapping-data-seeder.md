---
pageId: "117047349"
title: "3.7.10. Department Role Mapping Data Seeder"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-17T12:11:29.783Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117047349/3.7.10.+Department+Role+Mapping+Data+Seeder"
parentId: "97583105"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.10. Department Role Mapping Data Seeder

**Table of Contents**

> **Info**
>
> Create-user and Department design approved on 2026-10-17

## 1\. Initial pairs

Ten initial active default mappings; SUPER\_ADMIN has no mapping. Resolve department and role UUIDs by their canonical codes after the role migration.

| role\_code | department\_code | initial default/status |
| --- | --- | --- |
| SALES\_HEAD | SALES | true / ACTIVE |
| SALES\_MANAGER | SALES | true / ACTIVE |
| SALES\_EXECUTIVE | SALES | true / ACTIVE |
| BANK\_HR\_HEAD | HR | true / ACTIVE |
| BANK\_TECH\_ADMIN | TECHNOLOGY | true / ACTIVE |
| BANK\_BOARD\_DIRECTOR | EXECUTIVE\_OFFICE | true / ACTIVE |
| BANK\_REGIONAL\_MANAGER | BANKING\_OPERATIONS | true / ACTIVE |
| BANK\_BRANCH\_MANAGER | BANKING\_OPERATIONS | true / ACTIVE |
| BANK\_AUDITOR | AUDIT\_COMPLIANCE | true / ACTIVE |
| PLATFORM\_SUPPORT | PLATFORM\_SUPPORT | true / ACTIVE |

## 2\. Idempotent reconciliation

Key (department\_id,role\_id). Insert missing initial pairs only; preserve existing operational status and default choices. An administrator override is never reverted by a rerun. The three fixed Sales mappings are policy-owned invariants: verify active/default SALES and fail with diagnostics if incompatible, rather than silently repair. Do not add SUPER\_ADMIN or invitation permission to Sales Executives.

## 3\. SQL integrity and write behaviour

3.6.3.4. Department Role Mappings [[3.6.3.4. Department Role Mappings]] defines unique pair, one active default per role and inactive non-default constraints. Missing role/department refuses the seed transaction. A second active default refuses rather than overwrites operator state. No authentication/authorization side effect.

## 4\. Validation and ownership

Fresh DB: 7 department rows and 10 mapping rows, all ten correct role references; role count remains 11. Reruns preserve role IDs, edited catalogue records and operational statuses. Parent template/Notification seeds are unchanged by this slice.
