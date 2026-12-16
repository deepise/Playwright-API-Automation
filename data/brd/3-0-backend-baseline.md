---
pageId: "37650433"
title: "3.0. Backend Baseline"
spaceKey: "MIDAS"
version: 133
lastModified: "2026-08-27T13:10:21.385Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/37650433/3.0.+Backend+Baseline"
parentId: "5079051"
rootPageId: "5079051"
depth: 1
ancestors: ["3. Backend Platform"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.0. Backend Baseline

# Node.js / NestJS Baseline / Blueprint Guideline & Checklist

## Purpose

This document defines a reusable Node.js / NestJS baseline for banking and FinTech products. The goal is to provide a production-ready backend foundation that supports modular-monolith architecture initially while remaining ready for selective migration to independently deployable services later.

Recommended baseline stack:

- Node.js

- TypeScript

- NestJS

- Azure SQL

- Azure Service Bus

- Azure Redis

- Azure Blob Storage

- Azure Key Vault

- Azure App Configuration

- OpenTelemetry

- Application Insights / Azure Monitor

- Docker

- GitHub Actions

* * *

# Phase 1 — Define Blueprint Goals and Constraints

Before scaffolding, establish common engineering expectations.

## Checklist

- [x] Define supported Node.js LTS version
- [x] Define package manager and version
- [x] Define NestJS version
- [x] Define TypeScript version
- [x] Define repository strategy
- [x] Define modular-monolith principles
- [x] Define environment strategy: local, dev, QA, UAT, prod
- [x] Define naming conventions
- [x] Define branching strategy
- [x] Define semantic versioning policy
- [x] Define security baseline
- [x] Define observability baseline
- [x] Define API standards
- [x] Define testing expectations
- [x] Define CI/CD standards
- [x] Define Docker standards
- [x] Record significant decisions as ADRs

* * *

# Phase 2 — NestJS Project Scaffolding

Create the backend as a modular monolith with clear bounded modules.

Recommended structure:

```
src/
├── modules/
│   ├── identity/
│   ├── authorization/
│   ├── users/
│   └── tenants/
├── shared/
│   ├── database/
│   ├── messaging/
│   ├── cache/
│   ├── logging/
│   ├── security/
│   └── observability/
├── infrastructure/
├── config/
└── main.ts
```

Recommended module structure:

```
users/
├── application/
├── domain/
├── infrastructure/
├── api/
└── users.module.ts
```

## Checklist

- [x] Scaffold NestJS application
- [x] Enable TypeScript strict mode
- [x] Configure path aliases
- [x] Establish module boundaries
- [x] Define allowed dependency directions
- [x] Separate domain, application, API and infrastructure concerns
- [x] Add standard README and setup instructions
- [x] Define a future service-extraction strategy

* * *

# Phase 3 — Backend Development Standards

Recommended tools:

- ESLint

- Prettier

- Husky

- lint-staged

- commitlint

- Conventional Commits

## Checklist

- [x] Finalize ESLint configuration
- [x] Finalize Prettier configuration
- [x] Restrict unsafe `any`
- [x] Enforce import ordering
- [x] Define naming conventions
- [x] Define DTO naming standards
- [x] Define service/repository naming standards
- [x] Define file/module complexity guidance
- [x] Configure pre-commit hooks
- [x] Configure pre-push checks
- [x] Configure Conventional Commits
- [x] Ensure CI executes the same checks

* * *

# Phase 4 — Module Boundary Enforcement

Even within a single deployment, modules should behave like independently owned components.

Preferred dependency:

```
Data Aggregation
       ↓
Tenant Public Interface
```

Avoid:

```
Data Aggregation
       ↓
Tenant Repository Implementation
```

## Checklist

- [x] Define each module's public interface
- [x] Prevent direct access to another module's repositories
- [x] Prevent direct access to another module's internal entities
- [x] Define domain/application events for loose coupling
- [x] Add architecture tests or lint rules where practical
- [x] Document module ownership
- [x] Document allowed dependencies

* * *

# Phase 5 — Configuration Management

Use typed, validated configuration.

## Checklist

- [x] Define environment-specific configuration
- [x] Add startup configuration validation
- [x] Integrate Azure App Configuration
- [x] Integrate Azure Key Vault
- [x] Add feature-flag abstraction
- [x] Keep secrets out of source control
- [x] Prefer Managed Identity over credentials where supported
- [x] Fail fast when mandatory configuration is unavailable
- [x] Document all supported configuration keys

* * *

# Phase 6 — API Standards

Define one API convention for all products.

Example:

```
GET    /api/v1/users
GET    /api/v1/users/{id}
POST   /api/v1/users
PATCH  /api/v1/users/{id}
DELETE /api/v1/users/{id}
```

## Checklist

- [x] Standardize `/api/v1` versioning
- [x] Standardize resource naming
- [ ] Standardize HTTP verbs
- [x] Standardize HTTP status codes
- [ ] Define pagination convention
- [ ] Define filtering convention
- [ ] Define sorting convention
- [ ] Define search convention
- [x] Define request validation convention
- [ ] Define idempotency requirements
- [x] Define correlation-ID handling
- [ ] Define API deprecation strategy
- [ ] Define backward-compatibility policy

* * *

# Phase 7 — Standard API Error Model

Use one error contract across products.

Example:

```json
{
  "code": "USER_NOT_FOUND",
  "message": "User could not be found",
  "correlationId": "...",
  "details": []
}
```

## Checklist

- [x] Create global exception filter
- [x] Define business exceptions
- [x] Define validation exceptions
- [ ] Define infrastructure exceptions
- [x] Map exceptions to HTTP responses
- [x] Include correlation/reference ID
- [ ] Prevent SQL errors from reaching clients
- [x] Prevent stack traces from reaching clients
- [ ] Prevent internal table/schema details from reaching clients

* * *

# Phase 8 — Request Validation and Transformation

Recommended:

- class-validator

- class-transformer

## Checklist

- [x] Enable global validation pipe
- [x] Whitelist accepted properties
- [x] Reject unexpected properties where appropriate
- [ ] Enable DTO transformation
- [x] Build reusable custom validators
- [x] Standardize validation messages
- [x] Define request/body size limits
- [ ] Define file-upload validation conventions

* * *

# Phase 9 — Database Foundation

Provide a standard persistence abstraction.

Preferred flow:

```
Controller
    ↓
Application Service
    ↓
Domain
    ↓
Repository Interface
    ↓
Repository Implementation
    ↓
Database
```

## Checklist

- [x] Select ORM/data-access technology
- [x] Standardize migrations
- [x] Standardize transactions
- [x] Define repository pattern
- [x] Define connection management
- [x] Define query timeout
- [x] Define retry policy
- [x] Add database health check
- [ ] Define read/write patterns
- [x] Define audit-field conventions
- [x] Define soft-delete rules where applicable

* * *

# Phase 10 — Multi-Tenancy Foundation

Multi-tenancy should be a framework capability rather than repeated application logic.

Recommended flow:

```
Request
   ↓
Authentication
   ↓
Tenant Resolver
   ↓
TenantContext
   ↓
Authorization
   ↓
Repository
```

## Checklist

- [x] Define trusted tenant context
- [ ] Resolve tenant from authenticated context
- [x] Never trust arbitrary client-supplied schema names
- [x] Validate tenant status
- [ ] Implement tenant-aware repository abstraction
- [x] Implement schema resolution
- [ ] Implement tenant-aware cache keys
- [ ] Include tenant context in asynchronous messages
- [ ] Include tenant context in logs/traces
- [ ] Add automated cross-tenant isolation tests
- [x] Define controlled Super Admin cross-tenant access

* * *

# Phase 11 — Authentication Baseline

## Checklist

- [ ] Implement JWT issue/validation
- [ ] Define access-token lifetime
- [ ] Implement refresh-token support if required
- [ ] Implement token revocation where required
- [ ] Implement session expiration
- [ ] Implement password hashing
- [ ] Define password policy
- [ ] Maintain MFA readiness
- [ ] Maintain Microsoft Entra ID / enterprise SSO readiness
- [ ] Implement account lockout controls
- [ ] Implement brute-force protection
- [ ] Audit sensitive authentication events

* * *

# Phase 12 — Authorization Framework

Prefer permission/policy-based authorization over hard-coded role checks.

Example:

```
@RequirePermission('bank.users.create')
```

Avoid:

```
if (user.role === 'ADMIN')
```

## Checklist

- [ ] Define permission model
- [ ] Define role model
- [ ] Define scopes
- [ ] Define tenant scope
- [ ] Define resource ownership rules
- [ ] Build authorization guards
- [ ] Build reusable decorators
- [ ] Implement policy evaluation
- [ ] Add authorization audit logging
- [ ] Add negative authorization tests

* * *

# Phase 13 — Caching Framework

Use a common Redis abstraction.

Example naming pattern:

```
{product}:{tenantId}:dashboard:{dashboardId}:{period}
```

## Checklist

- [ ] Define cache abstraction
- [ ] Define key namespace
- [ ] Make cache keys tenant-aware
- [ ] Define TTL standards
- [ ] Define invalidation standards
- [ ] Use cache-aside where appropriate
- [ ] Add cache hit/miss metrics
- [ ] Define graceful behavior when Redis is unavailable
- [ ] Prevent caching sensitive data without explicit review

* * *

# Phase 14 — Messaging Framework

Use Azure Service Bus behind an internal abstraction.

Preferred usage:

```
messageBus.publish(
  'data.ingestion.requested',
  payload
);
```

Avoid calling the Azure SDK directly from every business module.

Recommended message envelope:

```json
{
  "messageId": "...",
  "messageType": "...",
  "version": 1,
  "tenantId": "...",
  "correlationId": "...",
  "timestamp": "...",
  "payload": {}
}
```

## Checklist

- [ ] Build publisher abstraction
- [ ] Build consumer abstraction
- [ ] Define message envelope
- [ ] Define message naming conventions
- [ ] Define versioning strategy
- [ ] Include message ID
- [ ] Include tenant ID
- [ ] Include correlation ID
- [ ] Include timestamp
- [ ] Implement retry policy
- [ ] Implement dead-letter handling
- [ ] Implement idempotent consumers
- [ ] Add distributed tracing propagation
- [ ] Define poison-message handling

* * *

# Phase 15 — Background Worker Blueprint

Use a separate runtime entry point while reusing the same domain/application modules.

Example:

```
apps/
├── api/
└── worker/
```

The worker consumes Azure Service Bus messages and runs asynchronous workloads.

## Checklist

- [ ] Create worker bootstrap
- [ ] Implement Service Bus consumer
- [ ] Define worker concurrency
- [ ] Implement graceful shutdown
- [ ] Implement retry handling
- [ ] Implement dead-letter handling
- [ ] Implement idempotency
- [ ] Add job telemetry
- [ ] Add poison-message protection
- [ ] Support independent worker scaling
- [ ] Ensure worker and API share reusable application/domain modules

* * *

# Phase 16 — Logging Baseline

Use structured JSON logging.

Recommended fields:

```
timestamp
level
service
environment
version
correlationId
tenantId
userId
operation
duration
```

## Checklist

- [x] Select Pino/Winston or agreed structured logger
- [x] Add correlation-ID middleware
- [x] Add request logging
- [x] Add business-operation logging
- [x] Define log levels
- [x] Define data-redaction rules
- [x] Define PII rules
- [x] Define banking-sensitive-data rules
- [ ] Integrate with Azure Monitor / Log Analytics
- [x] Ensure secrets/tokens are never logged

* * *

# Phase 17 — OpenTelemetry and Distributed Tracing

Target end-to-end traceability.

```
Browser
   ↓
Front Door
   ↓
API
   ↓
Service Bus
   ↓
Worker
   ↓
SQL / Cosmos / Redis
```

## Checklist

- [x] Configure OpenTelemetry
- [x] Propagate trace IDs across HTTP
- [ ] Propagate trace IDs through Service Bus
- [x] Instrument HTTP requests
- [ ] Instrument database calls
- [ ] Instrument Redis calls
- [ ] Instrument messaging
- [ ] Add custom business spans
- [ ] Export to Application Insights
- [x] Attach application version
- [x] Attach environment
- [ ] Attach tenant context safely

* * *

# Phase 18 — Health Checks

Recommended endpoints:

```
/health/live
/health/ready
```

Liveness should indicate that the process is running.

Readiness can verify required dependencies.

## Checklist

- [x] Add liveness endpoint
- [x] Add readiness endpoint
- [x] Add SQL readiness check
- [x] Add Redis readiness check
- [x] Add Cosmos DB readiness check if applicable
- [x] Add Service Bus readiness check
- [x] Add Blob Storage readiness check
- [x] Ensure dependency outages do not incorrectly fail process liveness
- [x] Integrate probes with hosting platform

* * *

# Phase 19 — Security Middleware

## Checklist

- [x] Configure Helmet/security headers
- [x] Define CORS policy
- [x] Configure rate limiting
- [x] Define request body limits
- [ ] Define upload/file-size limits
- [ ] Validate MIME/file types
- [x] Enforce HTTPS
- [ ] Configure secure cookies if used
- [x] Add dependency scanning
- [x] Add SAST
- [x] Add secret scanning
- [ ] Define SSRF protections where outbound calls exist

* * *

# Phase 20 — File and Object Storage Abstraction

For platforms using Azure Blob Storage, keep the SDK behind a shared abstraction.

## Checklist

- [ ] Define upload abstraction
- [ ] Define download abstraction
- [ ] Define immutable-file policy
- [ ] Define storage path/container conventions
- [ ] Make storage paths tenant-aware
- [ ] Add malware-scan workflow where required
- [ ] Define metadata conventions
- [ ] Define retention rules
- [ ] Define generated-report handling
- [ ] Use Managed Identity where supported

* * *

# Phase 21 — Testing Strategy

Recommended hierarchy:

```
Unit Tests
    ↓
Module Integration Tests
    ↓
Database Integration Tests
    ↓
API Integration Tests
    ↓
E2E Tests
```

## Checklist

- [x] Configure Jest or agreed test runner
- [x] Define test fixtures/builders
- [x] Define mocked-infrastructure strategy
- [x] Define integration database strategy
- [x] Add API contract tests
- [ ] Add authorization tests
- [ ] Add tenant-isolation tests
- [ ] Add Service Bus consumer tests
- [ ] Add idempotency tests
- [ ] Add negative security tests
- [x] Define minimum coverage thresholds

For multi-tenant banking systems, explicitly prove:

- [ ] A user from Tenant A cannot retrieve Tenant B data
- [ ] A user from Tenant A cannot mutate Tenant B data
- [ ] Cache entries cannot leak across tenants
- [ ] Asynchronous messages execute only within the intended tenant context

* * *

# Phase 22 — API Documentation

Generate OpenAPI/Swagger from day one.

## Checklist

- [x] Configure Swagger/OpenAPI
- [ ] Document authentication scheme
- [x] Document request DTOs
- [x] Document response DTOs
- [x] Document validation errors
- [x] Document standard error responses
- [x] Add examples
- [x] Document pagination/filtering
- [x] Include API version
- [x] Make OpenAPI specification downloadable
- [x] Validate API contract in CI

* * *

# Phase 23 — Repository Standards

Standard baseline files:

```
README.md
CONTRIBUTING.md
ARCHITECTURE.md
SECURITY.md
CODEOWNERS
CHANGELOG.md
.env.example
Dockerfile
docker-compose.yml
.github/
```

## Checklist

- [ ] Add developer onboarding instructions
- [ ] Add contribution guidelines
- [ ] Add architecture principles
- [ ] Add security guidance
- [ ] Add ownership rules
- [ ] Add environment configuration reference
- [ ] Add release/versioning guidance

* * *

# Phase 24 — CI Pipeline

Every pull request should run:

```
Checkout
   ↓
Install
   ↓
Lint
   ↓
Type Check
   ↓
Unit Tests
   ↓
Coverage
   ↓
Security Scan
   ↓
Build
```

## Checklist

- [x] Configure GitHub Actions
- [x] Run linting
- [x] Run TypeScript checks
- [x] Run unit tests
- [x] Run integration tests where appropriate
- [x] Validate coverage
- [x] Run dependency scanning
- [x] Run SAST/security scanning
- [x] Build Docker image
- [x] Scan Docker image
- [ ] Block merges on failed quality gates

* * *

# Phase 25 — Containerization

Create a standardized Docker build.

## Checklist

- [x] Use multi-stage Docker build
- [x] Use minimal runtime image
- [x] Run as non-root user
- [x] Configure health checks
- [ ] Produce immutable container image
- [x] Tag image with version/build metadata
- [x] Scan image for vulnerabilities
- [ ] Promote the same image across environments

Preferred promotion model:

```
DEV → QA → UAT → PROD
```

Do not rebuild different source code for each environment.

* * *

# Phase 26 — Local Development Environment

Aim for simple developer onboarding.

Example:

```
docker compose up
```

starts dependencies such as:

- SQL

- Redis

- local storage emulator

- mock infrastructure where appropriate

Then:

```
npm run dev
```

starts the application.

## Checklist

- [x] Provide Docker Compose
- [x] Provide `.env.example`
- [x] Document database migrations
- [ ] Document seed data
- [x] Document Service Bus/local messaging strategy
- [x] Document local authentication approach
- [x] Document common troubleshooting
- [x] Target new-developer productivity within approximately one hour

* * *

# Phase 27 — Shared Packages and Reuse

The blueprint/template should bootstrap a project, while shared libraries should continue evolving across products.

Potential packages:

```
@company/nest-logging
@company/nest-auth
@company/nest-authorization
@company/nest-observability
@company/nest-messaging
@company/nest-tenancy
@company/nest-config
@company/nest-cache
```

## Checklist

- [ ] Identify reusable capabilities
- [ ] Define package ownership
- [ ] Define semantic versioning
- [ ] Define compatibility policy
- [ ] Define upgrade process
- [ ] Avoid product-specific business logic in shared packages
- [ ] Establish release notes/changelog conventions

* * *

# Phase 28 — Dependency Governance

## Checklist

- [x] Assign dependency owners
- [x] Schedule periodic dependency reviews
- [x] Define vulnerability patch SLA
- [x] Define Node.js LTS upgrade policy
- [x] Define NestJS upgrade policy
- [x] Define TypeScript upgrade policy
- [x] Define ORM/database-driver upgrade policy
- [x] Define deprecated-library replacement policy
- [x] Automate dependency-update pull requests where appropriate

* * *

# Phase 29 — Reference Vertical Slice

The blueprint should prove the architecture end-to-end rather than only provide folders.

Recommended sample flow:

```
Authenticate User
       ↓
Authorize Permission
       ↓
REST API
       ↓
Application Service
       ↓
Tenant-Aware Repository
       ↓
Database
       ↓
Structured Logging
       ↓
Distributed Trace
       ↓
Automated Test
       ↓
CI Pipeline
```

Optionally include one asynchronous path:

```
API Request
    ↓
Service Bus
    ↓
Background Worker
    ↓
Database / Blob
    ↓
Telemetry
```

## Checklist

- [ ] Demonstrate authentication
- [ ] Demonstrate authorization
- [ ] Demonstrate tenant context
- [x] Demonstrate validation
- [ ] Demonstrate repository/database access
- [x] Demonstrate standardized error handling
- [x] Demonstrate structured logging
- [ ] Demonstrate tracing
- [x] Demonstrate automated tests
- [x] Demonstrate CI build
- [ ] Demonstrate asynchronous processing

* * *

# Definition of Done for Node/NestJS Blueprint

The backend blueprint is complete when it includes:

- [x] Reusable reference repository
- [x] Documented modular-monolith architecture
- [x] Module-boundary rules
- [x] Shared development standards
- [x] Typed configuration
- [ ] Authentication framework
- [ ] Authorization framework
- [ ] Multi-tenancy foundation
- [ ] Database/repository foundation
- [x] Standard API conventions
- [x] Standard error contract
- [ ] Redis/cache abstraction
- [ ] Azure Service Bus abstraction
- [ ] Background-worker runtime
- [x] Structured logging
- [x] OpenTelemetry/distributed tracing
- [x] Health checks
- [x] Security middleware
- [x] Testing framework
- [x] OpenAPI generation
- [x] CI/CD template
- [x] Docker baseline
- [x] Local developer setup
- [ ] Shared reusable packages
- [ ] Reference vertical slice proving the architecture end to end
