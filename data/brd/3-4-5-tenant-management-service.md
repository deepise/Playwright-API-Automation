---
pageId: "6488066"
title: "3.4.5. Tenant Management Service"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-10-18T13:53:09.428Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/6488066/3.4.5.+Tenant+Management+Service"
parentId: "4259871"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.4. Platform Services"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.5. Tenant Management Service

**Summary:** Manages the multi-tenant boundary — onboarding new client organizations and maintaining their core records.

### Purpose & Responsibilities

Since this is a multi-tenant SaaS (each bank is a separate tenant), this service is the root of tenant isolation. Every other service scopes its data by tenant ID, and that scoping starts here.

### Key Capabilities

| Capability | What it does |
| --- | --- |
| Tenant Onboarding | The workflow for adding a new client organization to the platform |
| Tenant CRUD | Create, read, and update tenant records (name, configuration, status) |

### Dependencies

Nearly every other service depends on this indirectly, since tenant ID scopes almost all data — users, dashboards, audit logs, sales pipeline.

### Azure Services Used

- Azure SQL — permanent bank/prospect identity, reference data and transactional configuration.

### Data Owned

Tenant records, tenant configuration and settings.

### Notes

Operational tenant isolation must be enforced through the owning tenant context, scoped repositories and approved SQL schema resolution. Prospect records do not enable operational Banking access. Cosmos Audit partitioning is a separate concern.

## 18 October 2026 — approved prospect identity and SQL boundary

SQL is now authoritative for bank identity/reference records. This supersedes the older Cosmos master-store statement. Creating a permanent TEN- code/PROSPECT record is not operational tenant provisioning. Region/branch hierarchy, bank-user invitations, banking-data schemas and subscription activation remain separately designed capabilities. Existing external-role unavailable responses are not unblocked by this feature.

3.5.4 Tenant APIs [[3.5.4. Tenant Management API Index]] · 3.5.11 Sales CRM APIs [[3.5.11. Sales CRM API Index]] · 3.5.12 Approvals APIs [[3.5.12. Approvals API Index]] · 3.6.4 Tenant models [[3.6.4. Tenant Management Data Model]] · 3.6.11 CRM models [[3.6.11. Sales CRM Data Model]] · 3.6.12 Approvals models [[3.6.12. Approvals Data Model]] · approved decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]].
