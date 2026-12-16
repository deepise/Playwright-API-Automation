---
pageId: "131006465"
title: "3.2.8. Glossary"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-27T08:14:18.586Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/131006465/3.2.8.+Glossary"
parentId: "5701670"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.2. Application Structure"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.2.8. Glossary

Terms as used in this repository. Where a term has an ADR or file, it is named; entries without a source are common usage. The entries for Principal, Gitleaks and Integration branch rest on code names and project conventions, not a dedicated definition; confirm the wording with the Architect.

| Term | Meaning in this repo |
| --- | --- |
| ADR | Architecture Decision Record in `docs/adr/` (stack choices, conventions, patterns). Records how the system is built |
| Decision record | PO ruling on API or business behaviour in `docs/decisions/`; numbered D1, D2 within a batch |
| PO | Product Owner. Rules on contracts and behaviour; Confluence edits and cloud changes go through the PO (`.claude/rules/team-workflow.md`) |
| Architect / Tech Lead | The two named dependency-governance reviewers (ADR-0052) |
| Spec / contract | The Confluence 3.5.x API page. Source of truth; code follows it. Internal contracts are numbered `3.5.x.Iy` |
| Reconciliation | Comparing the Confluence spec with the code and raising numbered PO decisions before coding (`contract-reconciliation` skill) |
| API status index | Table of every API and its status (BUILT, PARTIAL, STUB, MOCK, NOT STARTED, DEFERRED), kept in `docs/api-implementation-status.md` and Confluence 3.5.0 |
| appCode | Four-digit application error code returned in the error body; per-module ranges; catalogue in `docs/blueprint/error-codes.md`; 0000 to 0999 are system codes (ADR-0035) |
| BusinessException | Base class for deliberate, coded errors (`src/shared/errors/business.exception.ts`) |
| Module | A NestJS module under `src/modules/<name>` with layers api / application / domain / infrastructure and a `public-api` (ADR-0006) |
| Modular monolith | One deployable app with enforced internal module boundaries, extractable later (ADR-0006, ADR-0017) |
| public-api | A module's in-process surface that other modules may import (ADR-0024); not the HTTP `api/` layer |
| Port | An interface (often with a `Symbol` token) that decouples a caller from an implementation: repository ports in `domain/`, cross-module ports in `src/shared/` (for example `INVITATION_ASSIGNMENT_PORT`, `REPORTING_PLACEMENT`) |
| Adapter | The concrete implementation of a port (Prisma repository, provider) |
| Outbox (transactional outbox) | Audit events are first written to the SQL `audit_outbox` table in the same transaction as the business change, then relayed to Cosmos (ADR-0031, `src/shared/audit/README.md`) |
| Relay | The scheduled job moving outbox rows to their destination (`audit-outbox-relay.service.ts`; also Identity and Approvals notification relays) |
| Dead letter | An audit event that could not be delivered after retries; listed and replayed by `pnpm audit:replay-dead-letters` |
| Audit event | A record of who did what to which resource, with result, before/after and request context. Different from a log line (`logging-and-audit` skill) |
| Maker-checker | Dual control: one user proposes a sensitive change, a different user approves it (ADR-0027, Approvals module) |
| Tenant | A customer organisation (bank) whose data is isolated; resolved into a TenantContext per request (ADR-0042, `src/shared/tenancy/`). The resolver is designed but not built yet |
| Super Admin | Platform-level role with controlled cross-tenant access (ADR-0043); created by `pnpm bootstrap:super-admin` |
| Step-up | An extra verification (MFA) required before a sensitive operation; refused with a step-up-required exception (`src/shared/errors/step-up-required.exception.ts`) |
| Principal | The authenticated actor built from a session, available through `@CurrentPrincipal`; it carries no roles or permissions (Authorization decides those) |
| Permission / role | Catalogue entries seeded by Authorization (`system-permission-catalogue.ts`, `system-role-catalogue.ts`) and checked in application services |
| Seeder | Idempotent loader of system reference data, module-owned, run by `pnpm seed` (ADR-0059) |
| Lease (job lease) | SQL row ensuring one instance runs a scheduled job at a time (`src/shared/jobs/`, ADR-0058) |
| Idempotency key | Client-sent `Idempotency-Key` header letting a creation POST be retried safely |
| Row version / ETag | `row_version` column and `If-Match` precondition for optimistic concurrency |
| Vocabulary drift | A value list duplicated in a constant, a SQL CHECK constraint and a Joi rule; each module's `*-vocabulary-drift.spec.ts` keeps them aligned |
| Baseline (migration) | `prisma/migrations/20261017120000_baseline`, the squashed starting point of the schema |
| Snapshot isolation | SQL Server setting enabled per database by runbook, not by migration (`docs/deployment/sql-snapshot-isolation.md`) |
| GeoIP | Country/region/city enrichment of audit IPs from the DB-IP City Lite database (ADR-0062) |
| Promotion branch | `dev`, `qa`, `uat`, `main`; changes flow feature branch -> dev -> qa -> uat -> main, mapped to environments (ADR-0026, ADR-0032) |
| Integration branch | A long-lived feature branch that collects related PRs, for example `feat/user-management`; PRs into it get no CI (feature branches have no workflows) |
| Gate | A validation run that must pass: the pre-push hook (`pnpm validate`), CI (`validate:ci`), and the manual local gate on a fresh database (`local-gate` skill); also coverage and quality gates |
| Local gate | The CI-equivalent run on a fresh, migrated and seeded throwaway database, with no `.env` |
| Fresh database | A newly created uniquely named database built only from migrations, never the shared `brownbox_dev` |
| Evidence | Test results reported in four parts: local, GitHub CI, deployed, real-provider; skipped is not passed |
| Skill | A packaged workflow under `.claude/skills/` loaded on demand by Claude Code |
| Conventional Commits | Commit and PR title format enforced by commitlint (ADR-0010) |
| Spectral | OpenAPI linter run by `pnpm spec:lint` against `openapi.json` |
| Trivy / Semgrep / Gitleaks / Sonar | Image vulnerability scan, SAST, secret scan, and quality analysis in CI (ADR-0025, ADR-0048, ADR-0049) |
| Dependabot | Automated monthly dependency update PRs (`.github/dependabot.yml`) |
