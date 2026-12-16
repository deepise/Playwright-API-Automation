---
pageId: "81199105"
title: "3.4.1. Global Utilities"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-10-26T03:57:46.443Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/81199105/3.4.1.+Global+Utilities"
parentId: "4259871"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.4. Platform Services"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.1. Global Utilities

|  |
| --- |

# 1\. Purpose

This page defines reusable technical utilities, abstractions, and security primitives that are shared across platform modules.

These capabilities should remain domain-agnostic and should not contain Identity-, Authorization-, Tenant-, or other module-specific business rules.

Shared utilities provide common technical capabilities such as:

- Cryptographic primitives

- Secure random generation

- Secret access

- Runtime configuration

- Request context

- Authenticated principal

- Client IP resolution

- User-Agent parsing

- Audit infrastructure

- Logging redaction

- Rate limiting

- Time handling

- Validation

- Pagination and sorting

Module-specific business logic should remain inside the owning module.

* * *

# 2\. Shared Utility Catalogue

| Utility / Component | Purpose |
| --- | --- |
| `generateUuid()` | Generate UUID values |
| `generateSecureRandomBytes()` | Generate cryptographically secure random bytes |
| `generateSecureToken()` | Generate cryptographically secure random tokens |
| `sha256()` | Generate SHA-256 hashes |
| `hmacSha256()` | Generate HMAC-SHA-256 values |
| `timingSafeEqual()` | Compare sensitive cryptographic values safely |
| `encryptAesGcm()` | Encrypt recoverable sensitive values using AES-GCM |
| `decryptAesGcm()` | Decrypt AES-GCM-protected values |
| `normalizeEmail()` | Normalize email consistently across modules |
| `maskEmail()` | Mask email for UI/logging |
| `maskPhone()` | Mask phone number for UI/logging |
| `getUtcNow()` | Provide standardized UTC time |
| `addSeconds()` | UTC time calculation |
| `addMinutes()` | UTC time calculation |
| `addHours()` | UTC time calculation |
| `isExpired()` | Standard expiry evaluation |
| `generateCorrelationId()` | Generate correlation identifiers |
| `getRequestCorrelationId()` | Retrieve or establish request correlation ID |
| `getClientIp()` | Resolve server-observed client IP through approved trusted proxies |
| `parseUserAgent()` | Normalize browser, OS, and device metadata |
| `sanitizeForLogging()` | Redact sensitive fields before logging |
| `isValidUuid()` | Validate UUID format |
| `normalizeIpAddress()` | Normalize IPv4/IPv6 representation |
| `buildAuditContext()` | Create common audit-event context |
| `safeJsonSerialize()` | Serialize objects while excluding prohibited sensitive data |
| `createSecurityError()` | Create standardized internal security errors |
| `validateConstantValue()` | Validate controlled code-constant values |
| `buildPagination()` | Shared pagination handling |
| `buildSort()` | Shared sort handling |
| `renderTemplate()` | Render a text template using supplied placeholder values |
| `extractTemplatePlaceholders()` | Extract placeholder names referenced by a template |

* * *

# 3\. Shared Cryptographic & Security Primitives

The following cryptographic/security primitives are shared platform capabilities:

| Area | Technique / Algorithm | Purpose |
| --- | --- | --- |
| Cryptographic hashing | `SHA-256` | Generate secure hashes where the input has sufficient entropy |
| Keyed hashing | `HMAC-SHA-256` | Generate keyed cryptographic MAC values |
| Recoverable encryption | `AES-256-GCM` | Encrypt sensitive information that must later be decrypted |
| Random generation | Cryptographically Secure Pseudo-Random Number Generator (`CSPRNG`) | Generate secure random tokens, identifiers, and nonce values |
| Constant-time comparison | Timing-safe comparison | Compare MACs/verifiers without timing leakage |
| Encryption key storage | Azure Key Vault | Securely store cryptographic keys and secrets |
| Azure authentication | Managed Identity | Authenticate to Azure resources without embedded passwords |
| Transport security | TLS 1.2+ / current approved TLS policy | Protect data in transit |

These standards should be reused consistently across modules wherever the same security primitive is required.

* * *

# 4\. Shared Crypto Utilities

Cryptographic primitives should be implemented centrally under a shared crypto area.

Recommended structure:

```text
src/shared/crypto/
├── hash.ts
├── hmac.ts
├── encryption.ts
├── random.ts
├── timing-safe.ts
└── key-provider.interface.ts
```

* * *

# 5\. `hash.ts`

Purpose:

```text
Provide approved cryptographic hash functions.
```

Initial operation:

```text
sha256(value)
```

The utility provides the shared SHA-256 primitive.

Module-specific code determines where SHA-256 is appropriate for its domain.

This utility must not be used for user password hashing.

Password hashing remains an Identity-specific responsibility.

* * *

# 6\. `hmac.ts`

Purpose:

```text
Generate keyed cryptographic MAC values.
```

Initial operation:

```text
hmacSha256(key, value)
```

The HMAC key must be provided through the approved secret-management layer.

* * *

# 7\. `encryption.ts`

Purpose:

```text
Encrypt/decrypt sensitive information that must remain recoverable.
```

Initial operations:

```text
encryptAesGcm()

decryptAesGcm()
```

Possible future uses should require security review.

* * *

# 8\. `random.ts`

Purpose:

```text
Generate cryptographically secure random values.
```

Initial operations:

```text
generateSecureRandomBytes(bytes)

generateSecureToken(bytes)
```

These utilities use the approved cryptographically secure random generator.

Security-sensitive random values must not use non-cryptographic random generators.

* * *

# 9\. `timing-safe.ts`

Purpose:

```text
Perform timing-safe comparison for security-sensitive values.
```

Initial operation:

```text
timingSafeEqual(expected, actual)
```

This should use the approved cryptographic library rather than custom byte comparison.

* * *

# 10\. Secure Random Generation

All security-sensitive random values must use a cryptographically secure random generator.

For Node.js, use an approved cryptographic API such as:

```text
crypto.randomBytes()
```

Do not use:

```text
Math.random()
```

for security-sensitive values.

* * *

# 11\. Constant-Time Comparison

Cryptographic verifiers should be compared using a timing-safe mechanism where applicable.

Use approved library functions rather than ordinary string comparison.

This is relevant for:

```text
HMAC values

Token verifiers

Other security-sensitive byte comparisons
```

* * *

# 12\. Shared Secret Provider

Modules should not directly scatter Azure Key Vault calls throughout business logic.

A shared abstraction should be used:

```text
SecretProvider
```

Conceptually:

```typescript
interface SecretProvider {
  getSecret(name: string): Promise<string>;
}
```

Possible implementations:

```text
LocalSecretProvider

AzureKeyVaultSecretProvider
```

Architecture:

```text
Module
   ↓
SecretProvider
   ↓
Local .env / Local Secret Store
OR
Azure Key Vault
```

This keeps module code independent of the underlying secret source.

* * *

# 13\. Key and Secret Management

Secrets and cryptographic keys should follow the platform configuration standard:

```text
LOCAL
    → .env.local / local secret store

DEV
    → DEV Azure Key Vault

QA
    → QA Azure Key Vault

UAT
    → UAT Azure Key Vault

PROD
    → PROD Azure Key Vault
```

Secrets must never have insecure source-code defaults.

* * *

# 14\. Managed Identity

Where Azure supports it, we should prefer:

```text
Managed Identity
```

instead of storing long-lived credentials.

Examples:

```text
Application → Azure SQL

Application → Azure Key Vault

Application → Azure Storage
```

This reduces secret-management overhead and credential leakage risk.

* * *

# 15\. Transport Security

All external and internal service communication carrying sensitive information must use approved TLS.

Minimum baseline:

```text
TLS 1.2+
```

or the current organization-approved Azure security policy.

Sensitive operations must never be sent over plaintext HTTP outside approved local development scenarios.

* * *

# 16\. Shared Configuration Service

We should have a centralized configuration layer.

Recommended responsibilities:

```text
Read runtime configuration

Validate configuration schema

Expose strongly typed configuration

Fail fast on missing mandatory values

Prevent secrets from being logged
```

Possible structure:

```text
src/shared/config/
├── config.schema.ts
├── config.service.ts
└── config.types.ts
```

Runtime flow:

```text
Environment / Azure Configuration
        ↓
Configuration Schema Validation
        ↓
Typed Config Service
        ↓
Modules
```

* * *

# 17\. Shared Request Context

> **Info**
>
> **Approved request-context, SESSION\_IP\_CHANGED and GeoIP design —** 2026-10-21

2.1 Population. A request-scoped context (AsyncLocalStorage) is created once per HTTP request: `requestId` is generated by the server for each HTTP request; any inbound `X-Request-Id` is ignored. This does not alter the separately validated correlation-ID or tracing rules.

- requestId; correlationId and traceId under their existing validation and trust rules (correlation id: valid inbound UUID or generated; traceId: the active OpenTelemetry trace);

- ipAddress: the server-observed client IP under the existing trusted-proxy rule;

- userAgent: the raw User-Agent header, client-supplied and untrusted (parsed only for display: browser, OS, device type);

- actorUserId, sessionId, deviceId (server device UUID): only from the principal validated by the access-token guard, and only when one exists. Unauthenticated requests carry none of them. Background jobs, relays and seeders have no request context; no values are fabricated. X-Session-Id, X-Device-Id, X-Client-\* and X-Geo-\* headers are not authoritative evidence and are never copied into Audit.

2.2 Snapshot at publish. The shared AuditPublisher copies the approved non-actor request-context fields into the event contract before the event is written to the SQL audit outbox in the producer's transaction. The outbox payload is the durable snapshot; the relay and ingestion use only the persisted snapshot, never their own AsyncLocalStorage.

2.3 Trusted-context rules. The producer explicitly determines the event actor; the publisher never fills an omitted actor from request context. An event whose producer names no actor records `SYSTEM`. Automatic sessionId/deviceId stamping requires the producer-named user actor to equal the validated signed-in principal. A different actor or SYSTEM never inherits that principal’s session/device context. Unauthenticated login and MFA-verify paths carry neither; SESSION\_CREATED and LOGIN\_\* events published on those paths therefore have `request_context.device_id=null` (and no automatic sessionId). This does not change an event’s registered resource type: the session/device relationship remains in the existing Identity event resources and device linkage; USER\_DEVICE is the existing device-resource identifier. Refresh retains its reviewed explicit trusted session/device context, validated inside the refresh transaction for the same producer-named user; this is not an unauthenticated-context fallback.

- Authenticated identity (actorUserId, sessionId, deviceId) and server-observed network context (ipAddress) come only from the validated principal, the server-observed request, or explicit trusted producer context (2.3, 3.3.2). Request DTOs, query parameters and arbitrary headers can never override them.

- A producer may intentionally supply or override request-context fields only through the trusted producer API (for example a delegated or system event naming its actual actor, or a refresh supplying session evidence without an access-token principal); such overrides are explicit in code and reviewed per producer. They never infer a missing actor or associate another actor with the current principal’s session/device; refresh evidence is validated for the same named actor.

- userAgent remains untrusted descriptive data in every case.

2.4 Audit document. request\_context.device\_id is added (server device UUID). It is a linkable account/session identifier, kept distinct from client\_device\_id\_encrypted (the client-supplied installation id), and disclosed only through the existing scoped Audit read rules. request\_context.trace\_id is now filled. IP protection is unchanged: encrypted full value, masked form, keyed HMAC with key version; full IP visible 90 days to AUDIT.SENSITIVE\_DATA.READ with fresh MFA; retention 5 years active + 2 years archive (3.4.11.1 §19–22, §35–36).

Preserve existing optional actorType and activeTenantId/activeRegionId/activeBranchId fields under their approved trust rules. Selectors are context, never authorization evidence. This shared abstraction is not an authorization store.

* * *

# 18\. Shared Authenticated Principal

Identity should expose a normalized authenticated principal after successful authentication/session validation.

Recommended abstraction:

```text
AuthenticatedPrincipal
```

Conceptually:

```typescript
interface AuthenticatedPrincipal {
  userId: string;
  sessionId: string;
  deviceId?: string;
  authenticationMethod: string;
  credentialVersion: number;
  activeTenantId?: string;
  activeRegionId?: string;
  activeBranchId?: string;
}
```

The exact fields may evolve, but the principle is:

```text
Identity
    ↓
AuthenticatedPrincipal
    ↓
Authorization
```

The principal answers:

```text
Who successfully authenticated?

Which authenticated session is making the request?

What client/session context accompanies the request?
```

It does **not** answer:

```text
Which roles does the user have?

Which permissions are granted?

Where do those permissions apply?
```

Those concerns belong to the Authorization module.

Authorization should consume `AuthenticatedPrincipal` rather than directly depending on Identity repositories or database entities.

* * *

# 19\. Shared Client IP Utility

`getClientIp()` should:

```text
Read trusted network/proxy information

Validate forwarded headers

Resolve original client IP

Normalize IPv4/IPv6
```

It must not blindly trust arbitrary `X-Forwarded-For` values.

The implementation must align with our Azure ingress architecture.

* * *

# 20\. Shared User-Agent Parser

`parseUserAgent()` should convert raw browser/client information into normalized fields such as:

```text
deviceType

browserName

browserVersion

osName

osVersion

platformType
```

The output should be treated as contextual information, not strong physical-device identity.

* * *

# 21\. Shared Audit Infrastructure

Audit publishing should be reusable across every module.

Recommended shared components:

```text
AuditEventContract

AuditContextBuilder

AuditPublisher
```

Possible structure:

```text
src/shared/audit/
├── audit-event.contract.ts
├── audit-context.builder.ts
├── audit-publisher.ts
└── audit.types.ts
```

* * *

# 22\. `AuditEventContract`

Defines the common structure of all audit events.

Typical fields:

```text
eventCategory
eventType
result
actorType
actorId
tenantId
regionId
branchId
resourceType
resourceId
sessionId
deviceId
ipAddress
location
requestId
correlationId
traceId
occurredAt
metadata
```

Every module should publish against this shared contract.

* * *

# 23\. `AuditContextBuilder`

Purpose:

```text
Build common audit metadata automatically from RequestContext.
```

Modules should not manually re-create:

```text
actor

IP

session

device

correlation ID

timestamp
```

for every event.

Instead:

```text
Module-specific event
        ↓
AuditContextBuilder
        ↓
Standardized audit event
```

* * *

# 24\. `AuditPublisher`

Purpose:

```text
Publish audit events through the common audit infrastructure.
```

Modules should not directly write arbitrary Cosmos DB documents.

Instead:

```text
Identity
Authorization
Tenant Management
User Management
        ↓
AuditPublisher
        ↓
Audit persistence
        ↓
Cosmos DB
```

* * *

# 25\. Shared Logging Redaction Utility

A shared utility should be used such as:

```text
SensitiveDataRedactor
```

or:

```text
sanitizeForLogging()
```

Sensitive keys should include at minimum:

```text
password
currentPassword
newPassword
oldPassword
otp
accessToken
refreshToken
invitationToken
resetToken
authorization
cookie
password_hash
token_hash
token_ciphertext
privateKey
secret
apiKey
credential
credentials
connectionString
serviceAccount
clientSecret
accessKey
```

This redaction should integrate with:

```text
Application logger

HTTP request logging

Application Insights

OpenTelemetry

Exception tracking
```

* * *

# 26\. Shared Rate Limiting Infrastructure

The rate-limiting mechanism should be shared.

Recommended abstractions:

```text
RateLimiter

RateLimitStore

RateLimitResult
```

The shared layer owns:

```text
How rate limiting works

How counters are stored

How TTL/window logic works
```

Each module owns:

```text
Which actions are limited

What keys are used

What thresholds apply
```

* * *

# 27\. Shared Time Utilities

Shared time utilities include:

```text
getUtcNow()

addSeconds()

addMinutes()

addHours()

isExpired()
```

These utilities provide standardized UTC-based time calculation and expiry evaluation across modules.

* * *

# 28\. Shared Validation Utilities

Shared validation utilities include:

```text
isValidUuid()

normalizeIpAddress()

validateConstantValue()
```

These utilities provide common technical validation without embedding module-specific business rules.

* * *

# 29\. Shared Serialization & Error Utilities

Shared technical utilities include:

```text
safeJsonSerialize()

createSecurityError()
```

`safeJsonSerialize()` serializes objects while excluding prohibited sensitive data.

`createSecurityError()` creates standardized internal security errors.

* * *

# 30\. Shared Pagination & Sorting

Shared query helpers include:

```text
buildPagination()

buildSort()
```

These provide consistent pagination and sorting behavior across modules.

* * *

# 31\. Shared Correlation Utilities

Shared correlation utilities include:

```text
generateCorrelationId()

getRequestCorrelationId()
```

These provide standardized correlation identifiers across requests and platform operations.

* * *

# 32\. Shared Data Normalization & Masking

Shared normalization and masking utilities include:

```text
normalizeEmail()

maskEmail()

maskPhone()
```

These provide consistent handling of common values across modules.

* * *

# 33\. Shared Template Utilities

Shared template utilities provide generic placeholder extraction and template rendering capabilities that can be reused across platform modules.

These utilities must remain domain-agnostic and must not contain Notification-, Identity-, Authorization-, Tenant-, or other module-specific business rules.

Initial operations:

```text
renderTemplate()

extractTemplatePlaceholders()
```

* * *

## `renderTemplate()`

Purpose:

```text
Safely render a generic text template using supplied placeholder values.
```

Conceptually:

```typescript
renderTemplate(
  template: string,
  variables: Record<string, unknown>
): string
```

Example:

```typescript
renderTemplate(
  'Hello {{userName}}, welcome to {{bankName}}.',
  {
    userName: 'Hardik',
    bankName: 'ABC Bank',
  },
);
```

Result:

```text
Hello Hardik, welcome to ABC Bank.
```

The utility is responsible only for generic template rendering mechanics such as:

```text
Placeholder substitution

Safe value conversion

Approved escaping behavior

Consistent placeholder syntax
```

It must not understand domain concepts such as:

```text
Notification Type

Notification Channel

Notification Template

Recipient

EMAIL

PUSH

IN_APP

Locale fallback
```

Those responsibilities remain inside the owning module.

For example:

```text
NotificationTemplateRenderer
        ↓
renderTemplate()
        ↓
Rendered String
```

The utility must not execute arbitrary code, expressions, scripts, or functions contained within stored template content.

Template content must be treated as data rather than executable code.

* * *

## `extractTemplatePlaceholders()`

Purpose:

```text
Extract placeholder names referenced by a generic text template.
```

Conceptually:

```typescript
extractTemplatePlaceholders(
  template: string
): string[]
```

Example:

```typescript
extractTemplatePlaceholders(
  'Hello {{userName}}, welcome to {{bankName}}.'
);
```

Result:

```text
[
  "userName",
  "bankName"
]
```

The utility should return normalized placeholder names without interpreting their business meaning.

For example:

```text
{{userName}}
{{bankName}}
{{reportName}}
```

produces:

```text
userName

bankName

reportName
```

The utility must not decide:

```text
Whether a placeholder is required

Whether a placeholder is valid for a Notification Type

Whether supplied variables satisfy a Notification Template

Whether a template can be delivered
```

Those are module-specific responsibilities.

For Notifications:

```text
NotificationPlaceholderValidator
        ↓
extractTemplatePlaceholders()
        ↓
Extracted Placeholder Names
        ↓
Compare with Notification template requirements
        ↓
Notification-specific validation
```

* * *

## Placeholder Syntax

The initial shared placeholder syntax should be:

```text
{{placeholderName}}
```

Examples:

```text
{{userName}}

{{bankName}}

{{reportName}}

{{invitationUrl}}
```

Placeholder names should follow a predictable technical naming convention.

Recommended:

```text
camelCase
```

Examples:

```text
userName

bankName

branchName

reportName

invitationUrl
```

Avoid:

```text
User Name

bank-name

BANK_NAME

user.name
```

unless nested-object placeholder support is explicitly introduced later.

The initial implementation should remain intentionally simple.

* * *

## Security Requirements

Template rendering must be treated as string interpolation, not code execution.

The shared implementation must not support arbitrary:

```text
JavaScript execution

Function invocation

Dynamic code evaluation

eval()

Template-supplied executable expressions
```

For example, a stored template must never be capable of executing:

```text
{{someFunction()}}

{{process.env.SECRET}}

{{constructor.constructor(...)}}
```

Only explicitly supplied placeholder values may be resolved.

Modules remain responsible for deciding which values may safely be supplied to a template.

* * *

## Shared vs Module-Specific Responsibility

The Shared layer owns:

```text
Placeholder syntax

Placeholder extraction

Generic value substitution

Safe rendering mechanics
```

The consuming module owns:

```text
Template selection

Required-placeholder definition

Business validation

Locale selection/fallback

Channel-specific rendering

Domain-specific variables

Delivery behavior
```

For Notifications:

```text
NotificationTemplateService
        ↓
Select Notification Template

NotificationPlaceholderValidator
        ↓
Validate required placeholders
        ↓
extractTemplatePlaceholders()

NotificationTemplateRenderer
        ↓
renderTemplate()
        ↓
Rendered Notification Content
```

This keeps the Shared utility reusable without introducing Notification domain knowledge into the Global layer.

* * *

# 34\. Developer Guidelines

## Do Not Implement Cryptographic Algorithms Manually

Use approved and maintained libraries.

Do not create custom implementations of:

```text
AES

HMAC

Random token generation
```

* * *

## Never Store Plaintext Secrets

Do not persist sensitive secret material unless the design explicitly requires encrypted recoverable storage.

* * *

## Never Log Security Secrets

Sensitive values must be redacted from:

```text
Application logs

HTTP logs

Application Insights

OpenTelemetry

Exception tracking

Audit events
```

* * *

## Keep Algorithm Parameters Centralized

Do not allow individual developers or modules to choose different:

```text
Hash algorithms

Encryption algorithms

Token generation approaches
```

without architecture/security approval.

* * *

## Support Key and Algorithm Versioning

Cryptographic implementations should support controlled future migration.

Examples:

```text
Encryption key v1 → v2

Signing key v1 → v2
```

* * *

# 35\. Shared vs Module-Specific Rule

The governing rule is:

```text
Does the capability know about a specific business/domain concept?
        │
        ├── YES
        │     ↓
        │   Keep it inside the owning module
        │
        └── NO
              ↓
          Can multiple modules reuse it?
              │
              ├── YES → Shared
              └── NO  → Keep local to the owning module
```

Shared code should provide:

```text
Technical primitives

Infrastructure abstractions

Cross-cutting contracts
```

Module code should provide:

```text
Domain policy

Lifecycle behavior

Business/security orchestration
```

* * *

# 35\. Recommended Shared Structure

```text
src/shared/
│
├── crypto/
│   ├── hash.ts
│   ├── hmac.ts
│   ├── encryption.ts
│   ├── random.ts
│   ├── timing-safe.ts
│   └── key-provider.interface.ts
│
├── config/
│   ├── config.schema.ts
│   ├── config.service.ts
│   └── config.types.ts
│
├── request-context/
│   ├── request-context.ts
│   ├── request-context.provider.ts
│   └── request-context.middleware.ts
│
├── audit/
│   ├── audit-event.contract.ts
│   ├── audit-context.builder.ts
│   ├── audit-publisher.ts
│   └── audit.types.ts
│
├── security/
│   └── sensitive-data-redactor.ts
│
├── rate-limit/
│   ├── rate-limiter.ts
│   ├── rate-limit-store.ts
│   └── rate-limit.types.ts
│
└── utils/
    ├── time.ts
    ├── validation.ts
    ├── correlation.ts
    ├── masking.ts
    ├── pagination.ts
    ├── sorting.ts
    └── serialization.ts
    └── template.ts
```

* * *

# 36\. Summary

The Global / Shared layer contains reusable platform capabilities such as:

```text
Cryptographic primitives

Secure random generation

Timing-safe comparison

Secret-provider abstraction

Configuration service

RequestContext

AuthenticatedPrincipal

Client IP resolution

User-Agent parsing

Audit infrastructure

Sensitive-data redaction

Rate-limiting infrastructure

UTC/time utilities

Validation utilities

Correlation utilities

Normalization/masking utilities

Serialization/error utilities

Pagination/sorting utilities

Template rendering/extraction utilities
```

## Request context, session network transitions and GeoIP — approved amendment

> **Info**
>
> **Approved request-context, SESSION\_IP\_CHANGED and GeoIP design —** 2026-10-21

2.1 Population. A request-scoped context (AsyncLocalStorage) is created once per HTTP request: `requestId` is generated by the server for each HTTP request; any inbound `X-Request-Id` is ignored. This does not alter the separately validated correlation-ID or tracing rules.

- requestId; correlationId and traceId under their existing validation and trust rules (correlation id: valid inbound UUID or generated; traceId: the active OpenTelemetry trace);

- ipAddress: the server-observed client IP under the existing trusted-proxy rule;

- userAgent: the raw User-Agent header, client-supplied and untrusted (parsed only for display: browser, OS, device type);

- actorUserId, sessionId, deviceId (server device UUID): only from the principal validated by the access-token guard, and only when one exists. Unauthenticated requests carry none of them. Background jobs, relays and seeders have no request context; no values are fabricated. X-Session-Id, X-Device-Id, X-Client-\* and X-Geo-\* headers are not authoritative evidence and are never copied into Audit.

2.2 Snapshot at publish. The shared AuditPublisher copies the approved non-actor request-context fields into the event contract before the event is written to the SQL audit outbox in the producer's transaction. The outbox payload is the durable snapshot; the relay and ingestion use only the persisted snapshot, never their own AsyncLocalStorage.

2.3 Trusted-context rules. The producer explicitly determines the event actor; the publisher never fills an omitted actor from request context. An event whose producer names no actor records `SYSTEM`. Automatic sessionId/deviceId stamping requires the producer-named user actor to equal the validated signed-in principal. A different actor or SYSTEM never inherits that principal’s session/device context. Unauthenticated login and MFA-verify paths carry neither; SESSION\_CREATED and LOGIN\_\* events published on those paths therefore have `request_context.device_id=null` (and no automatic sessionId). This does not change an event’s registered resource type: the session/device relationship remains in the existing Identity event resources and device linkage; USER\_DEVICE is the existing device-resource identifier. Refresh retains its reviewed explicit trusted session/device context, validated inside the refresh transaction for the same producer-named user; this is not an unauthenticated-context fallback.

- Authenticated identity (actorUserId, sessionId, deviceId) and server-observed network context (ipAddress) come only from the validated principal, the server-observed request, or explicit trusted producer context (2.3, 3.3.2). Request DTOs, query parameters and arbitrary headers can never override them.

- A producer may intentionally supply or override request-context fields only through the trusted producer API (for example a delegated or system event naming its actual actor, or a refresh supplying session evidence without an access-token principal); such overrides are explicit in code and reviewed per producer. They never infer a missing actor or associate another actor with the current principal’s session/device; refresh evidence is validated for the same named actor.

- userAgent remains untrusted descriptive data in every case.

2.4 Audit document. request\_context.device\_id is added (server device UUID). It is a linkable account/session identifier, kept distinct from client\_device\_id\_encrypted (the client-supplied installation id), and disclosed only through the existing scoped Audit read rules. request\_context.trace\_id is now filled. IP protection is unchanged: encrypted full value, masked form, keyed HMAC with key version; full IP visible 90 days to AUDIT.SENSITIVE\_DATA.READ with fresh MFA; retention 5 years active + 2 years archive (3.4.11.1 §19–22, §35–36).

Preserve existing optional actorType and activeTenantId/activeRegionId/activeBranchId fields under their approved trust rules. Selectors are context, never authorization evidence. This shared abstraction is not an authorization store.

- Request context: authenticated, unauthenticated and background population; no fabricated values; trusted-override rules (including refresh-supplied context); snapshot persisted in the outbox and used by the relay (no ALS reads at ingestion).

- Session IP change: canonical equivalence (IPv6 forms, IPv4-mapped IPv6); null-previous initialization without event; one committed transition under concurrent same-IP observations; A→B→A yields two events; observation commits independently of a failing handler; refresh observation commits only with a successful refresh; transition and outbox entry roll back together; no update of expired/revoked/invalid sessions; /me and refresh do not extend idle expiry; renewal no longer writes the IP.

- Disclosure: previousIpHash absent for ordinary readers, present for privileged readers with fresh MFA, and counted as a sensitive reveal; previousIpMasked visible to permitted readers; publish-time rejection of malformed or over-length values.

- Geo: disabled switch and field gates; non-public addresses; no match; partial results; stale dataset used with warning; missing or corrupt file (no reader); lookup failure; reader-reload failure keeps last-known-good; SHA-256 mismatch rejected; no coordinates persisted; geo\_source only when a field is derived.

- Refresh: bounded download, redirect, timeout and decompression caps; pinned schema fixture; partial sample records accepted; conditional create (no overwrite); failed refresh keeps last-known-good.

- Reported separately: local validation, GitHub CI, deployed verification, real Azure Blob and Cosmos provider checks, and measured peak memory during the reader swap.

References: Identity constants [[3.3.2.1. Code Constants]] · Identity I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]] · Audit utilities and GeoIP runbook [[3.4.11.1. Audit Module Utilities]] · Audit Events model [[3.6.10.1. Audit Events]] · Audit configuration [[3.3.11.2. Non-Secret Config]] · Audit Viewer [[2.8.20. Audit Event Viewer]].

## Catalogue names versus physical implementation —

Utility names in this design catalogue express capabilities, not a requirement to introduce aliases solely to match names. 3.4.1.1 Shared Utilities and Infrastructure Catalogue [[3.4.1.1. Shared Utilities and Infrastructure Catalogue (Addendum to Global Utilities)]] records the implementation-session mapping: correlation through the logging/correlation-context helpers, log redaction through redactLogObject and SensitiveDataRedactor, and errors through BusinessException subclasses/shared exception types. The reported absence of generateCorrelationId, getRequestCorrelationId, sanitizeForLogging, createSecurityError and a shared buildSort must be checked against the integration commit before being called code-verified. Do not implement new wrapper functions solely to eliminate this naming difference. Endpoint sort allowlists and semantic validation remain owned by each endpoint contract.
