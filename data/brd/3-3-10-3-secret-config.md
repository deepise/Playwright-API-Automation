---
pageId: "86441995"
title: "3.3.10.3. Secret Config"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-09-24T10:44:59.462Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/86441995/3.3.10.3.+Secret+Config"
parentId: "86900740"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.10. Notifications"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.10.3. Secret Config

|  |
| --- |

# Notifications Secret Runtime Configuration

These values must never have source-controlled defaults.

| Secret Variable | Local | DEV | QA | UAT | PROD | Purpose |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_ACS_CREDENTIAL` | Local/test secret | DEV Key Vault | QA Key Vault | UAT Key Vault | PROD Key Vault | Azure Communication Services authentication credential for EMAIL delivery where Managed Identity is unavailable |
| `NOTIFICATION_FCM_CREDENTIALS` | Local/test credential | DEV Key Vault | QA Key Vault | UAT Key Vault | PROD Key Vault | Firebase / FCM authentication credential where workload identity is unavailable |
| `NOTIFICATION_BLOB_STORAGE_CONNECTION_STRING` | Local secret if credential-bearing | Key Vault only if credential-bearing | Same | Same | Same | Azure Blob Storage connection string for notification attachments only where Managed Identity is unavailable |
| `SQL_PASSWORD` | Local secret if needed | Prefer not used | Prefer not used | Prefer not used | Prefer not used | SQL password only where Managed Identity is unavailable |
| `SQL_CONNECTION_STRING` | Local secret if credential-bearing | Key Vault only if credential-bearing | Same | Same | Same | Full SQL connection string only when it contains credentials |
| `NOTIFICATION_SMS_PROVIDER_CREDENTIALS` | Not configured | Not configured | Not configured | Not configured | Not configured | Reserved for future SMS provider authentication |
| `NOTIFICATION_WHATSAPP_PROVIDER_CREDENTIALS` | Not configured | Not configured | Not configured | Not configured | Not configured | Reserved for future WhatsApp provider authentication |

* * *

## Azure Communication Services

EMAIL delivery uses:

```text
Azure Communication Services
```

Non-secret ACS configuration belongs in:

```
3.3.10.2. Non-Secret Config
```

Examples:

```
NOTIFICATION_EMAIL_PROVIDER

NOTIFICATION_EMAIL_ACS_ENDPOINT

NOTIFICATION_EMAIL_SENDER_ADDRESS

NOTIFICATION_EMAIL_SENDER_NAME
```

Authentication material belongs here.

Preferred cloud authentication:

```
Managed Identity
```

Where Managed Identity is supported:

```
NOTIFICATION_ACS_CREDENTIAL
```

should not be required.

Fallback:

```
Azure Key Vault
    ↓
NOTIFICATION_ACS_CREDENTIAL
```

The application must never store ACS access keys or credential-bearing connection strings in:

```
Source Code

Repository Files

Docker Images

Database Tables

Logs
```

* * *

## Firebase / FCM

PUSH delivery uses:

```
Firebase Cloud Messaging
```

Non-secret configuration such as:

```
NOTIFICATION_PUSH_PROVIDER

NOTIFICATION_FCM_PROJECT_ID
```

belongs in:

```
3.3.10.2. Non-Secret Config
```

Authentication material belongs here:

```
NOTIFICATION_FCM_CREDENTIALS
```

Depending on deployment architecture, this may represent:

```
Firebase Service Account Credential

Workload Identity Configuration

Equivalent provider authentication material
```

Preferred cloud design:

```
Workload Identity / Managed Federated Identity
```

where supported.

If long-lived FCM credentials are required:

```
Store in Azure Key Vault
```

and load them securely at runtime.

Do not store Firebase private keys in:

```
.env committed to Git

Source Code

Container Images

SQL

Notification configuration tables
```

* * *

## Attachment Blob Storage

Notification attachment metadata is stored in SQL.

Attachment binary content is stored in:

```
Azure Blob Storage
```

Non-secret Blob configuration belongs in:

```
3.3.10.2. Non-Secret Config
```

Examples:

```
NOTIFICATION_ATTACHMENT_STORAGE_PROVIDER

NOTIFICATION_ATTACHMENT_CONTAINER_NAME
```

Preferred cloud authentication:

```
Managed Identity
```

Therefore DEV / QA / UAT / PROD should ideally not require:

```
NOTIFICATION_BLOB_STORAGE_CONNECTION_STRING
```

If credential-bearing connection strings are unavoidable:

```
Azure Key Vault
```

must be used.

Do not persist:

```
Storage Account Key

SAS Signing Key

Credential-Bearing Connection String
```

inside Notification database entities.

* * *

## SQL Credentials

Notifications uses SQL for its core entities.

Preferred Azure SQL authentication remains:

```
Managed Identity
```

Therefore DEV / QA / UAT / PROD should ideally have:

```
No SQL username/password
```

If password-based SQL authentication is unavoidable:

```
SQL_PASSWORD

SQL_CONNECTION_STRING
```

must remain secret configuration.

A SQL connection string is considered secret only when it contains authentication material.

For example:

```
Server Name
Database Name
Port
Encrypt Setting
```

are not inherently secrets.

But:

```
User ID
Password
Access Token
Credential
```

make the value secret.

* * *

## Future SMS Provider

SMS is supported conceptually by:

```
NOTIFICATION_CHANNEL.SMS
```

but no SMS provider has been selected or implemented yet.

Therefore:

```
NOTIFICATION_SMS_PROVIDER_CREDENTIALS
```

should remain:

```
Not configured
```

until a provider is chosen.

When introduced:

```
Provider Name
Endpoint / Region
Sender Information
```

belong in Non-Secret Config.

Values such as:

```
API Key

Client Secret

Signing Secret

Authentication Token
```

belong here in Secret Config.

Do not introduce speculative provider-specific secret names before provider selection.

* * *

## Future WhatsApp Provider

The same principle applies to:

```
WHATSAPP
```

No WhatsApp provider is currently selected.

Therefore:

```
NOTIFICATION_WHATSAPP_PROVIDER_CREDENTIALS
```

remains unconfigured.

Once implemented:

```
Provider API endpoint
Business account identifier
Phone number identifier
```

may be non-secret depending on the provider.

Values such as:

```
Access Token

Client Secret

Webhook Verification Secret

Signing Secret
```

must be stored as secrets.

* * *

## Values That Must Not Be Added Here

The following are non-secret Notifications configuration and should remain in:

```
3.3.10.2. Non-Secret Config
```

Examples:

```
NOTIFICATION_ENABLED

NOTIFICATION_EMAIL_ENABLED

NOTIFICATION_PUSH_ENABLED

NOTIFICATION_IN_APP_ENABLED

NOTIFICATION_EMAIL_PROVIDER

NOTIFICATION_PUSH_PROVIDER

NOTIFICATION_EMAIL_ACS_ENDPOINT

NOTIFICATION_EMAIL_SENDER_ADDRESS

NOTIFICATION_EMAIL_SENDER_NAME

NOTIFICATION_FCM_PROJECT_ID

NOTIFICATION_ATTACHMENT_CONTAINER_NAME

NOTIFICATION_RETRY_MAX_ATTEMPTS

NOTIFICATION_RETRY_INITIAL_DELAY_SECONDS

NOTIFICATION_PROCESSING_BATCH_SIZE

NOTIFICATION_IN_APP_RETENTION_DAYS

NOTIFICATION_DELIVERY_ATTEMPT_RETENTION_DAYS
```

Disclosure of those values does not itself grant access to the provider or platform.

* * *

## Values That Must Not Be Stored as Secrets Here

The following are stable Notifications vocabulary and belong in:

```
3.3.10.1. Code Constants
```

Examples:

```
NOTIFICATION_CHANNEL

NOTIFICATION_PROVIDER

NOTIFICATION_CATEGORY

NOTIFICATION_PRIORITY

NOTIFICATION_STATUS

NOTIFICATION_DELIVERY_STATUS

NOTIFICATION_DELIVERY_FAILURE_REASON
```

These are not credentials.

* * *

## Key Vault Naming

For Azure environments, secrets should use consistent Key Vault names.

Conceptually:

```
notification-acs-credential

notification-fcm-credentials

notification-blob-storage-connection-string
```

If SQL credential fallback is required:

```
sql-password

sql-connection-string
```

Actual Key Vault naming should follow the platform-wide naming convention.

The environment should normally be represented by:

```
Separate Environment Key Vault
```

rather than embedding:

```
dev

qa

uat

prod
```

inside application secret-variable names.

* * *

## Secret Rotation

Provider secrets must support rotation without code changes.

Conceptually:

```
Key Vault Secret
        ↓
Rotate Credential
        ↓
Application Reload / Restart
        ↓
New Credential Used
```

Rotation policy should be defined by the platform security/infrastructure standard.

Notifications should not persist historical secret values.

* * *

## Logging Rules

The following must never be logged:

```
NOTIFICATION_ACS_CREDENTIAL

NOTIFICATION_FCM_CREDENTIALS

NOTIFICATION_BLOB_STORAGE_CONNECTION_STRING

SQL_PASSWORD

Credential-bearing SQL_CONNECTION_STRING

Future SMS credentials

Future WhatsApp credentials
```

Logging configuration should mask:

```
password

secret

credential

token

apiKey

privateKey

connectionString
```

where applicable.

Provider error responses must also be sanitized before logging or persistence.

* * *

## Local Development

Local development may use:

```
.env.local
```

or an approved local secret store.

Example conceptually:

```
NOTIFICATION_ACS_CREDENTIAL=<local-test-secret>

NOTIFICATION_FCM_CREDENTIALS=<local-test-credential>

NOTIFICATION_BLOB_STORAGE_CONNECTION_STRING=<local-storage-secret>
```

`.env.local` must:

```
Remain gitignored

Never be committed

Never contain production credentials
```

Mock/local provider implementations may also be used to avoid requiring real cloud credentials during ordinary local development.

* * *

## Cloud Environments

Preferred model:

```
DEV
QA
UAT
PROD
    ↓
Azure Managed Identity / Workload Identity
    ↓
Azure Key Vault only where secrets are actually required
```

Ideal target:

```
Azure SQL
    → Managed Identity

Azure Blob Storage
    → Managed Identity

Azure ACS
    → Managed Identity where supported

Firebase / FCM
    → Workload Identity where supported
```

Long-lived secret material should be treated as a fallback rather than the preferred authentication model.

* * *

# Secret Configuration Summary

```
Notifications Secret Config
│
├── EMAIL Provider Authentication
│   └── NOTIFICATION_ACS_CREDENTIAL
│
├── PUSH Provider Authentication
│   └── NOTIFICATION_FCM_CREDENTIALS
│
├── Attachment Storage Authentication
│   └── NOTIFICATION_BLOB_STORAGE_CONNECTION_STRING
│
├── Database Authentication
│   ├── SQL_PASSWORD
│   └── SQL_CONNECTION_STRING
│
├── Future SMS Authentication
│   └── NOTIFICATION_SMS_PROVIDER_CREDENTIALS
│
└── Future WhatsApp Authentication
    └── NOTIFICATION_WHATSAPP_PROVIDER_CREDENTIALS
```

The governing principle is:

```
If disclosure grants or materially helps grant access
    → Secret Config

If it changes by environment but does not grant access
    → Non-Secret Config

If it is stable Notifications vocabulary
    → Code Constant
```
