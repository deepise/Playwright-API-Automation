---
pageId: "5668899"
title: "3.4.3. RBAC & Authorization Service"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-09-21T18:08:09.767Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/5668899/3.4.3.+RBAC+Authorization+Service"
parentId: "4259871"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.4. Platform Services"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.3. RBAC & Authorization Service

**Summary:** Determines what an authenticated user is allowed to do, based on role, tenant, and scope.

### Purpose & Responsibilities

Where Identity answers "who are you," this service answers "what can you do." Centralizing permission logic here means no individual service re-implements its own access rules — a common source of security gaps when done inconsistently.

### Key Capabilities

| Capability | What it does |
| --- | --- |
| Role Scope Definitions | Defines what each role (Director, Admin, Manager, etc.) can access, scoped per tenant |
| Policy Evaluation | Runtime check of whether a user/role/tenant combination may perform a specific action |
| Role Guards | Middleware-level checks that block unauthorized requests before they reach business logic |
| Role Change Validations / Invalidations | Ensures tokens issued under an old role are invalidated when that role changes |

### Dependencies

Consumes identity/session context from **Identity & Authentication**. Consulted by every Business and Operational service before privileged actions (Data Export, viewing Audit logs, etc.).

### Azure Services Used

- **Cosmos DB** — role and policy definitions

- **Redis** — caches evaluated policies to avoid recomputing on every request

### Data Owned

Role definitions, permission-to-role mappings, per-tenant scope overrides.

### Notes

Policy evaluation sits on the hot path of nearly every request, which is why it's cached — but cache invalidation on role change needs to be immediate, not eventually consistent, to avoid a window where a demoted user retains old permissions.
