---
pageId: "89948165"
title: "3.3.11.3. Secret Config"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-23T05:28:53.580Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/89948165/3.3.11.3.+Secret+Config"
parentId: "89784332"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.11. Audit"]
modules: ["audit"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.11.3. Secret Config

|  |
| --- |

* * *

# Audit Secret Runtime Configuration

These values must never have source-controlled defaults.

| Secret Variable | Local | DEV | QA | UAT | PROD | Purpose |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_PII_ENCRYPTION_KEY` | Local secret | DEV Key Vault | QA Key Vault | UAT Key Vault | PROD Key Vault | Encrypts protected Audit fields such as email, full IP address and client device identifier |
| `AUDIT_IP_HMAC_KEY` | Local secret | DEV Key Vault | QA Key Vault | UAT Key Vault | PROD Key Vault | Produces the deterministic protected IP correlation value |
| `AUDIT_COSMOS_CONNECTION_STRING` | Local/emulator secret if required | Prefer not used | Prefer not used | Prefer not used | Prefer not used | Cosmos DB credential-bearing connection string only where Managed Identity is unavailable |
| `AUDIT_ARCHIVE_STORAGE_CONNECTION_STRING` | Local secret if required | Prefer not used | Prefer not used | Prefer not used | Prefer not used | Azure Blob credential-bearing connection string only where Managed Identity is unavailable |

* * *

# 1\. Audit PII Encryption Key

Audit stores selected protected values in encrypted form.

Examples:

```text
actor.email_encrypted

network_context.ip_address_encrypted

client_context.client_device_id_encrypted
```

These values should use the existing:

```text
Shared Platform Encryption Utility
```

rather than implementing Audit-specific cryptographic algorithms.

The Audit module owns only the:

```text
Key / Key Reference
```

used for Audit data.

Conceptually:

```text
Audit Module
        ↓
Shared Encryption Utility
        ↓
AUDIT_PII_ENCRYPTION_KEY
        ↓
Encrypted Audit Field
```

The application must not implement:

```text
Custom Encryption Algorithm

Custom Cipher

Custom Key Derivation
```

inside the Audit module.

* * *

# 2\. Why Audit Uses a Dedicated Encryption Key

Even though the encryption utility is shared, Audit should use a dedicated cryptographic key rather than reusing unrelated module keys such as:

```text
IDENTITY_PUSH_TOKEN_ENCRYPTION_KEY
```

Reasons:

```text
Cryptographic separation

Independent rotation

Least privilege

Reduced blast radius

Clear ownership

Audit-specific access policy
```

Therefore:

```text
Shared Utility
    ≠
Shared Key
```

The recommended model is:

```text
Shared Encryption Implementation

+

Audit-Specific Key Material
```

* * *

# 3\. `AUDIT_PII_ENCRYPTION_KEY`

Purpose:

```text
Encrypt protected personally identifiable
or security-sensitive Audit context.
```

Current protected fields include:

```text
Email Address

Full IP Address

Client Device Identifier
```

Conceptually:

```text
email
    ↓
encrypt()
    ↓
email_encrypted
```

```text
full IP
    ↓
encrypt()
    ↓
ip_address_encrypted
```

```text
client_device_id
    ↓
encrypt()
    ↓
client_device_id_encrypted
```

The key must never be persisted inside:

```text
Cosmos DB

Audit Event Metadata

Archive Files

Application Logs

Source Code

Docker Image

Repository Files
```

* * *

# 4\. Encryption Key Version

The encrypted Audit payload should support cryptographic key rotation.

The **key value** is secret.

The **key version identifier** is not.

Therefore, if the existing platform encryption utility requires a key version such as:

```text
v1
```

introduce a Non-Secret Config such as:

```text
AUDIT_PII_ENCRYPTION_KEY_VERSION = v1
```

and store the version alongside encrypted values where required by the shared encryption format.

Conceptually:

```text
Ciphertext
+
Key Version
```

allows historical immutable Audit documents to remain decryptable after future key rotation.

Do not rewrite five years of Audit history merely because the active encryption key changes.

* * *

# 5\. Deterministic IP Correlation Key

Audit stores:

```text
ip_address_hash
```

for long-term correlation.

This must **not** be created using:

```text
SHA256(ipAddress)
```

alone.

IP addresses have a relatively small and predictable input space, which makes plain hashing vulnerable to enumeration.

Use:

```text
HMAC
```

through the existing shared cryptographic utility.

Conceptually:

```text
Normalized IP
        ↓
HMAC(
    AUDIT_IP_HMAC_KEY,
    normalizedIp
)
        ↓
ip_address_hash
```

* * *

# 6\. `AUDIT_IP_HMAC_KEY`

Purpose:

```text
Produce a deterministic protected value
for correlating identical IP addresses
without storing/querying the original plaintext.
```

The property must remain:

```text
Deterministic
```

so:

```text
203.0.113.47
```

always produces the same protected correlation value for the same active key.

This allows investigations such as:

```text
Did multiple historical Audit events
originate from the same original IP?
```

without exposing the IP address.

* * *

# 7\. Do Not Reuse Identity HMAC Keys

Audit must not reuse secrets such as:

```text
IDENTITY_LOGIN_IDENTIFIER_HMAC_KEY

IDENTITY_MFA_OTP_HMAC_KEY
```

Those keys have different security purposes.

Recommended cryptographic separation:

```text
Login Identifier Correlation
    → Identity key

OTP Verification
    → Identity key

Audit IP Correlation
    → AUDIT_IP_HMAC_KEY
```

This limits cross-domain cryptographic coupling.

* * *

# 8\. IP HMAC Key Rotation

There is an important characteristic of deterministic correlation keys:

```text
Changing the HMAC key
    ↓
Changes the derived IP hash
```

Therefore historical events generated under different key versions cannot automatically be correlated using the new hash alone.

The shared cryptographic design should therefore support:

```text
HMAC Key Version
```

where needed.

Recommended corresponding Non-Secret Config:

```text
AUDIT_IP_HMAC_KEY_VERSION = v1
```

Historical events should retain enough cryptographic version metadata to interpret which key version generated the correlation value.

Do not rewrite immutable historical Audit events during routine key rotation.

* * *

# 9\. Cosmos DB Authentication

Audit active storage uses:

```text
Azure Cosmos DB for NoSQL
```

Preferred Azure authentication:

```text
Managed Identity
```

Conceptually:

```text
Audit Service
        ↓
Managed Identity
        ↓
Cosmos DB RBAC
```

For:

```text
DEV
QA
UAT
PROD
```

the preferred state is therefore:

```text
No Cosmos Account Key

No Cosmos Connection String
```

inside application secrets.

* * *

# 10\. `AUDIT_COSMOS_CONNECTION_STRING`

This is a fallback only.

Use it when:

```text
Managed Identity
```

is unavailable for the target environment.

A credential-bearing Cosmos connection string must be treated as secret because it can grant access to Audit data.

Store it in:

```text
Azure Key Vault
```

Never store it in:

```text
appsettings

.env committed to Git

Source Code

CI logs

Dockerfiles

Cosmos documents

Confluence examples containing real values
```

* * *

# 11\. Cosmos Authorization Principle

Managed Identity should receive only the Cosmos permissions required by Audit.

Conceptually:

Audit ingestion identity:

```text
Create Audit Documents
```

Audit query identity:

```text
Read Audit Documents
```

Retention/archive processing:

```text
Read
+
Controlled Delete
```

The application should not receive broad Cosmos account-management permissions merely because it needs data-plane access.

Where separate worker identities are practical, permissions should follow:

```text
Least Privilege
```

* * *

# 12\. Archive Blob Authentication

Audit archive storage uses:

```text
Azure Blob Storage
```

Preferred authentication:

```text
Managed Identity
```

Conceptually:

```text
Audit Archive Worker
        ↓
Managed Identity
        ↓
Azure Blob Storage
```

Therefore cloud environments should ideally not require:

```text
AUDIT_ARCHIVE_STORAGE_CONNECTION_STRING
```

* * *

# 13\. `AUDIT_ARCHIVE_STORAGE_CONNECTION_STRING`

Use only when Managed Identity is unavailable.

If the connection string contains:

```text
Storage Account Key

Credential

Shared Secret
```

it must be stored in:

```text
Azure Key Vault
```

The non-secret values remain in:

```text
3.3.11.2. Non-Secret Config
```

for example:

```text
AUDIT_ARCHIVE_STORAGE_PROVIDER

AUDIT_ARCHIVE_CONTAINER_NAME

AUDIT_ARCHIVE_PATH_PREFIX
```

* * *

# 14\. Archive Access Credentials

Do not store permanent:

```text
SAS Token

Blob Access Token

Storage Account Key
```

inside Audit documents or archive manifests.

For future Phase 2 temporary downloads, prefer:

```text
Short-Lived User Delegation SAS

or

Equivalent Managed-Identity-Based
temporary access mechanism
```

rather than introducing a long-lived:

```text
AUDIT_ARCHIVE_SAS_SECRET
```

now.

No additional Phase 2 signing secret is required in the current design.

* * *

# 15\. Archive Manifest Security

Archive manifests may contain:

```text
Period

Tenant Scope

Record Count

Checksum

Archive File Reference

Created Timestamp
```

They must not contain:

```text
Encryption Keys

Storage Credentials

SAS Tokens

Key Vault Secrets
```

Checksums themselves are not secrets.

* * *

# 16\. Existing Platform Encryption Utility

Audit should reuse the cryptographic capabilities already established by the platform.

Conceptually:

```text
Audit
    ↓
Shared Encryption Utility
    ↓
SecretProvider
    ↓
Azure Key Vault
```

This keeps Audit independent of:

```text
Key Vault SDK

Secret Storage Implementation

Encryption Algorithm Plumbing
```

The Audit module should request the required key through the existing shared secret/encryption abstraction.

* * *

# 17\. Secret Provider

Cloud environments should follow the existing platform model:

```text
Module
    ↓
SecretProvider
    ↓
Azure Key Vault
```

Local:

```text
Module
    ↓
SecretProvider
    ↓
.env.local / approved local secret store
```

Audit business/domain code must not call Azure Key Vault directly.

* * *

# 18\. Local Development

Local development may use:

```text
.env.local
```

or another approved local secret store.

Conceptual example:

```text
AUDIT_PII_ENCRYPTION_KEY=<local-test-key>

AUDIT_IP_HMAC_KEY=<local-test-key>

AUDIT_COSMOS_CONNECTION_STRING=<local-emulator-credential>

AUDIT_ARCHIVE_STORAGE_CONNECTION_STRING=<local-storage-credential>
```

`.env.local` must:

```text
Remain gitignored

Never be committed

Never contain DEV / QA / UAT / PROD secrets
```

Local Cosmos Emulator / storage emulator credentials may be used where appropriate.

* * *

# 19\. Cloud Environments

Preferred cloud model:

```text
DEV
QA
UAT
PROD
    ↓
Managed Identity
+
Azure Key Vault
```

Specifically:

```text
Cosmos DB
    → Managed Identity

Azure Blob Storage
    → Managed Identity

Audit PII Encryption
    → Key Vault-protected Audit key

Audit IP HMAC
    → Key Vault-protected Audit key
```

Therefore, in a correctly configured cloud deployment, the actual mandatory Audit secrets should primarily be:

```text
AUDIT_PII_ENCRYPTION_KEY

AUDIT_IP_HMAC_KEY
```

while credential-bearing:

```text
AUDIT_COSMOS_CONNECTION_STRING

AUDIT_ARCHIVE_STORAGE_CONNECTION_STRING
```

should ideally not exist.

* * *

# 20\. Key Vault Naming

Conceptual Key Vault secret names:

```text
audit-pii-encryption-key

audit-ip-hmac-key
```

Fallback-only secrets:

```text
audit-cosmos-connection-string

audit-archive-storage-connection-string
```

Do not embed environment names into application variable names.

Prefer:

```text
Separate Environment Key Vault
```

for:

```text
DEV

QA

UAT

PROD
```

* * *

# 21\. Secret Rotation

Audit secrets must support rotation without code changes.

Conceptually:

```text
Key Vault
    ↓
New Key Version
    ↓
Configuration / SecretProvider resolves version
    ↓
New Audit events use new key
    ↓
Historical events remain decryptable
through historical key version
```

Rotation must not require:

```text
Updating historical Cosmos documents

Rewriting archived Audit files
```

The platform encryption envelope/key-version model must support immutable historical data.

* * *

# 22\. Encryption Key Retention

Audit active history is retained for:

```text
5 Years
```

and archive for:

```text
2 Additional Years
```

Therefore historical cryptographic key versions required to decrypt protected Audit data may need to remain available for up to:

```text
7 Years
```

or until all Audit data encrypted by that key version has been permanently deleted.

Do not destroy an old encryption key version immediately after rotation if retained Audit data still requires it.

Key-retention policy must align with:

```text
Audit Data Retention Policy
```

* * *

# 23\. HMAC Key Retention

The same principle applies to historical:

```text
ip_address_hash
```

values where key-version-aware verification/correlation is required.

Old HMAC key versions must not be destroyed while the retained data still requires them for approved investigation workflows.

However, access to historical HMAC keys should remain tightly controlled.

* * *

# 24\. Logging Rules

The following must never be logged:

```text
AUDIT_PII_ENCRYPTION_KEY

AUDIT_IP_HMAC_KEY

AUDIT_COSMOS_CONNECTION_STRING

AUDIT_ARCHIVE_STORAGE_CONNECTION_STRING
```

Also never log decrypted:

```text
Full Email

Full IP Address

Client Device Identifier
```

unless an explicitly approved secure investigation workflow requires display to an authorized user.

Application logs must never become an alternate plaintext copy of encrypted Audit PII.

* * *

# 25\. Error Handling

Cryptographic or secret retrieval failures must not result in:

```text
Falling back to plaintext storage
```

For example:

```text
Encryption Key unavailable
        ↓
Audit event must not persist
email_plaintext
```

Instead:

```text
Audit Publication Fails
        ↓
Retry
        ↓
DLQ if exhausted
        ↓
High-Severity Operational Alert
```

The same applies to:

```text
HMAC Key Unavailable

Cosmos Credential Failure

Archive Storage Credential Failure
```

according to the affected processing path.

**Read path.** If a key version needed to disclose a field to an authorized viewer is unavailable, or the ciphertext fails authentication, the Audit read fails with 503/7008 and a high-severity alert. It never returns ciphertext and never presents a masked value as a complete response. Masked output is only for viewers who are not eligible for disclosure.

* * *

# 26\. No Plaintext Fallback

These configurations must never exist:

```text
AUDIT_ALLOW_PLAINTEXT_EMAIL_FALLBACK=true

AUDIT_ALLOW_PLAINTEXT_IP_FALLBACK=true

AUDIT_ALLOW_PLAINTEXT_DEVICE_ID_FALLBACK=true
```

Protection is mandatory.

Failure to protect required PII is a processing failure, not a reason to weaken the storage policy.

* * *

# 27\. Values That Do Not Belong in Secret Config

The following are non-secret and remain in:

```text
3.3.11.2. Non-Secret Config
```

Examples:

```text
AUDIT_COSMOS_DATABASE_NAME

AUDIT_COSMOS_CONTAINER_NAME

AUDIT_COSMOS_CAPACITY_MODE

AUDIT_ACTIVE_RETENTION_YEARS

AUDIT_ARCHIVE_RETENTION_YEARS

AUDIT_ARCHIVE_CONTAINER_NAME

AUDIT_ARCHIVE_PATH_PREFIX

AUDIT_ARCHIVE_FORMAT

AUDIT_ARCHIVE_COMPRESSION

AUDIT_MAX_EVENT_SIZE_KB

AUDIT_MAX_METADATA_SIZE_KB

AUDIT_MAX_CHANGES_SIZE_KB

AUDIT_FULL_IP_ACCESS_DAYS

AUDIT_QUERY_MAX_RANGE_DAYS

AUDIT_INGESTION_BATCH_SIZE
```

Disclosure of these values does not itself grant access.

* * *

# 28\. Values That Do Not Belong Here Because They Are Code Constants

The following remain in:

```text
3.3.11.1. Code Constants
```

```text
AUDIT_EVENT_TYPE

AUDIT_SCHEMA_VERSION

AUDIT_ARCHIVE_FORMAT_TYPE

AUDIT_ARCHIVE_COMPRESSION_TYPE

AUDIT_PARTITION_PLATFORM_SCOPE
```

They are stable application vocabulary and are not secrets.

* * *

# 29\. Secret Configuration Summary

```text
Audit Secret Config
│
├── Audit Field Encryption
│   └── AUDIT_PII_ENCRYPTION_KEY
│
├── Deterministic IP Correlation
│   └── AUDIT_IP_HMAC_KEY
│
├── Cosmos Authentication
│   └── AUDIT_COSMOS_CONNECTION_STRING
│       └── Fallback only
│
└── Archive Storage Authentication
    └── AUDIT_ARCHIVE_STORAGE_CONNECTION_STRING
        └── Fallback only
```

Preferred cloud deployment:

```text
Audit
│
├── Cosmos
│   └── Managed Identity
│
├── Blob Archive
│   └── Managed Identity
│
└── Cryptographic Keys
    └── Azure Key Vault
```

* * *

# 30\. Final Rule

Use:

```text
Does disclosure grant access
or reveal cryptographic material?
        ↓
Secret Config
```

Use:

```text
Does the value vary by environment
without granting access?
        ↓
Non-Secret Config
```

Use:

```text
Is the value stable Audit vocabulary?
        ↓
Code Constants
```

For Audit specifically:

```text
Credentials
+
Encryption/HMAC Key Material
        ↓
Secret Config

Cosmos / Archive Names
+
Retention / Limits / Operational Settings
        ↓
Non-Secret Config

Event Types / Schema Vocabulary
        ↓
Code Constants
```

## Request context, session network transitions and GeoIP — approved amendment

> **Info**
>
> **Approved request-context, SESSION\_IP\_CHANGED and GeoIP design —** 2026-10-21

No new secret is introduced. Use managed identity for Blob; no account key/SAS/provider credential/connection string. Reuse Audit IP HMAC/encryption capabilities. Active AUDIT\_IP\_HMAC\_KEY\_VERSION is non-secret and newly bounded1–20 alphanumeric; v1 remains valid. Historical key resolution/protected envelopes remain unchanged. No historical record rewrite or silent key rotation to meet this cap.

References: Identity constants [[3.3.2.1. Code Constants]] · Identity I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]] · Audit utilities and GeoIP runbook [[3.4.11.1. Audit Module Utilities]] · Audit Events model [[3.6.10.1. Audit Events]] · Audit configuration [[3.3.11.2. Non-Secret Config]] · Audit Viewer [[2.8.20. Audit Event Viewer]].
