---
pageId: "69271558"
title: "3.3.2.3. Secret Config"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-26T03:57:33.160Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/69271558/3.3.2.3.+Secret+Config"
parentId: "69206035"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.2. Identity & Authentication"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.2.3. Secret Config

|  |
| --- |

# Identity Secret Runtime Configuration

These values must never have source-controlled defaults.

| Secret Variable | Local | DEV | QA | UAT | PROD | Purpose |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_PASSWORD_PEPPER` | `.env.local` / local secret store | DEV Key Vault | QA Key Vault | UAT Key Vault | PROD Key Vault | Optional password pepper |
| `IDENTITY_MFA_OTP_HMAC_KEY` | Local secret | DEV Key Vault | QA Key Vault | UAT Key Vault | PROD Key Vault | Keyed OTP verifier |
| `IDENTITY_LOGIN_IDENTIFIER_HMAC_KEY` | Local secret | DEV Key Vault | QA Key Vault | UAT Key Vault | PROD Key Vault | Protects login identifier HMAC |
| `IDENTITY_ACCESS_TOKEN_SIGNING_PRIVATE_KEY` | Local development key | DEV Key Vault | QA Key Vault | UAT Key Vault | PROD Key Vault | Signs access tokens |
| `IDENTITY_PUSH_TOKEN_ENCRYPTION_KEY` | Local secret | DEV Key Vault | QA Key Vault | UAT Key Vault | PROD Key Vault | Encrypts stored FCM/push tokens |
| `IDENTITY_FCM_CREDENTIALS` | Local/test credential | DEV Key Vault | QA Key Vault | UAT Key Vault | PROD Key Vault | FCM authentication where workload identity is unavailable |
| `EMAIL_PROVIDER_API_KEY` | Local/mock | DEV Key Vault | QA Key Vault | UAT Key Vault | PROD Key Vault | Email provider credential |
| `GEOIP_API_KEY` | Optional local | DEV Key Vault | QA Key Vault | UAT Key Vault | PROD Key Vault | GeoIP provider secret if required |

For Azure SQL, our preferred design remains:

```
Managed Identity
```

so DEV/QA/UAT/PROD ideally have **no database password at all**.

## Shared credentials and unused SQL names —

Shared database credentials are owned by 3.3.1.2 Platform Secret Config [[3.3.1.2. Platform Secret Config]]. `DATABASE_URL` is the documented Prisma connection setting. `SQL_PASSWORD` and `SQL_CONNECTION_STRING` are implementation-session reported unused/reserved names; they are removed from this active Identity catalogue and retained in the platform legacy inventory pending code verification. Do not provision them to satisfy this page, and do not delete existing settings or Key Vault secrets without checking actual consumers. This is an ownership/documentation correction, not a credential migration.
