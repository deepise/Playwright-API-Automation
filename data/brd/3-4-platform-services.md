---
pageId: "4259871"
title: "3.4. Platform Services"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-10-26T03:57:42.728Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/4259871/3.4.+Platform+Services"
parentId: "5079051"
rootPageId: "5079051"
depth: 1
ancestors: ["3. Backend Platform"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4. Platform Services

### Overview

Platform Services is the shared backbone of the InsightBox SaaS platform — twelve services, currently built as modules within a single Node.js monolith, that together handle everything from user identity through to the dashboards Directors and CxOs actually see. The monolith-first approach is deliberate: service boundaries are defined clearly enough today that any of these twelve can be extracted into an independent microservice later without a redesign, but we're not paying that operational cost until scale requires it.

### Why three domains?

Services are grouped into three domains, not by technical layer, but by *why they exist*:

| Domain | What it answers | Services |
| --- | --- | --- |
| **Foundational** | Who is this, what tenant do they belong to, what are they allowed to do? | -   Identity & Authentication<br>    <br>- RBAC / Authorization<br>    <br>- User Management<br>    <br>- Tenant Management |
| **Business** | What does the platform actually do with financial data? | -   Data Ingestion<br>    <br>- Data Aggregation<br>    <br>- Data Visualization<br>    <br>- Data Export |
| **Operational** | How do we know it's working, and how do we prove it to a regulator? | -   Notification / Alert<br>    <br>- Audit & Compliance<br>    <br>- Sales / CRM<br>    <br>- System Health |

Foundational services are dependencies for almost everything else. Business services are the product. Operational services keep the product trustworthy and running.

### Complete Service Directory

Reference: [https://brownbox-consulting.atlassian.net/wiki/spaces/MIDAS/whiteboard/589825?whiteboard-linked-object=CvuTeG0Yg-AtAtHPTRWa-%2CqSxg20FcSuNVVCtuRRaXR%2Cgdc03vKIT5sjDDqNYasWK%2C4-9YnQaD-pp-rk8Xvxita%2CMU\_UDeqpRKHTL7qaXNWTP%2CpURPBY2276doaurn-SXIc%2CRUKvufEDNwbFPD8VZD1Id%2CwJoNd5hBtmolqIRzYmkw8](https://brownbox-consulting.atlassian.net/wiki/spaces/MIDAS/whiteboard/589825?whiteboard-linked-object=CvuTeG0Yg-AtAtHPTRWa-%2CqSxg20FcSuNVVCtuRRaXR%2Cgdc03vKIT5sjDDqNYasWK%2C4-9YnQaD-pp-rk8Xvxita%2CMU_UDeqpRKHTL7qaXNWTP%2CpURPBY2276doaurn-SXIc%2CRUKvufEDNwbFPD8VZD1Id%2CwJoNd5hBtmolqIRzYmkw8)

| # | Service | Domain | One-line purpose |
| --- | --- | --- | --- |
| 1 | Identity & Authentication Service | Foundational | Proves who is making a request |
| 2 | RBAC / Authorization Service | Foundational | Decides what an authenticated user can do |
| 3 | User Management Service | Foundational | Owns the lifecycle of user records |
| 4 | Tenant Management Service | Foundational | Owns the multi-tenant boundary |
| 5 | Data Ingestion Service | Business | Turns uploaded CSVs into trusted, structured data |
| 6 | Data Aggregation Service | Business | Rolls up raw data into period summaries |
| 7 | Data Visualization Service | Business | Serves dashboards and widgets |
| 8 | Data Export Service | Business | Turns live data into shareable PDF/CSV reports |
| 9 | Notification / Alert Service | Operational | Single channel for reaching users outside the app |
| 10 | Audit & Compliance Service | Operational | Records who did what, when — for compliance |
| 11 | Sales / CRM Service | Operational | Tracks the commercial pipeline and bank onboarding |
| 12 | System Health Service | Operational | Shows whether the platform itself is healthy |

 [image: InsightBox Technology.jpg]

### Architecture Principles

- **Modular monolith, not microservices — yet.** Each service above is a clearly bounded module inside one Node.js codebase. Clean boundaries now make future extraction straightforward; premature microservices would slow the team down for no benefit at this scale.

- **Tenant isolation is enforced at the data layer.** Every service that stores data scopes it by tenant ID — this is the single most important boundary in a multi-tenant product.

- **Every service either produces audit events or is auditable.** This isn't optional tooling for a platform handling financial data.

- **Azure-hosted, Central India region**, with Cosmos DB, Redis, Blob Storage, and Azure Communication Services as the shared data/messaging backbone across services.

### Related Documentation

- Azure Infrastructure & Cost Model (Dev / QA / Staging / Production)

- Enterprise Production Architecture (security-hardened, banking-data posture)

- Non-Prod and Production Physical Architecture Diagrams

## Shared implementation catalogue —

| Page | Purpose |
| --- | --- |
| 3.4.1.1 Shared Utilities and Infrastructure Catalogue [[3.4.1.1. Shared Utilities and Infrastructure Catalogue (Addendum to Global Utilities)]] | Physical implementation inventory and design-name mappings; complements 3.4.1 Global Utilities [[3.4.1. Global Utilities]] without changing business module numbering. |
