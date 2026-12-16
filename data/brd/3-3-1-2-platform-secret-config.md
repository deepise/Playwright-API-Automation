---
pageId: "126976001"
title: "3.3.1.2. Platform Secret Config"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-26T03:57:24.003Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/126976001/3.3.1.2.+Platform+Secret+Config"
parentId: "69107713"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.1. Global"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.1.2. Platform Secret Config

> **Info**
>
> Documented 2026-10-23 from the repository (`src/config/env.validation.ts`, `src/config/configuration.ts`, `src/config/bootstrap.config.ts`, `docs/deployment/azure-environment-setup.md`). Names and purposes only; no secret value appears on this page or may be committed to the repository. Documentation is not deployment evidence.

# Platform Secret Runtime Configuration

These values must never have source-controlled defaults. They are shared by every module. Module-specific secrets are on 3.3.2.3 (Identity), 3.3.3.3 (Authorization), 3.3.4.3 (User Management), 3.3.5.3 (Tenant Management), 3.3.10.3 (Notifications), 3.3.11.3 (Audit), 3.3.12.3 (Sales CRM) and 3.3.13.3 (Approvals). Non-secret platform settings are on 3.3.1.1.

* * *

# Platform Secrets

| Secret Variable | Local | DEV (intended; unverified) | QA (intended; unverified) | UAT (intended; unverified) | PROD (intended; unverified) | Purpose |
| --- | --- | --- | --- | --- | --- | --- |
| `DATABASE_URL` | .env.local (local SQL container connection string) | DEV Key Vault secret `database-url`, referenced by an App Service Key Vault reference | QA Key Vault | UAT Key Vault | PROD Key Vault | Prisma connection string for Azure SQL. It may carry a credential, so it is a secret. Required in a deployed environment (empty is refused), never defaulted. Unset locally means no database is configured (PrismaService treats it as not configured). |
| `COSMOS_KEY` | Local emulator key (public, fixed, documented by Microsoft) | Not used: Managed Identity (DefaultAzureCredential) | Not used: Managed Identity | Not used: Managed Identity | Not used: Managed Identity; the public emulator key is refused in prod | Cosmos DB account key, for the local emulator or a non-production account where Managed Identity is unavailable. Prefer Managed Identity everywhere in Azure. |
| `COSMOS_CONNECTION_STRING` | not set | Prefer not used | Prefer not used | Prefer not used | Prefer not used | Fallback credential only, where neither Managed Identity nor COSMOS\_ENDPOINT plus COSMOS\_KEY is available. Supersedes AUDIT\_COSMOS\_CONNECTION\_STRING (a value in the old name is refused at startup). |
| `BOOTSTRAP_SUPER_ADMIN_INITIAL_PASSWORD` | .env.local, local only | Key Vault secret `bootstrap-super-admin-initial-password`, removed after handover | Same as DEV | Same as DEV | Same as DEV | One-time initial password for the first Super Admin, read only by the bootstrap command (never by the running application). Deployed environments take it from Key Vault and remove it once the administrator has taken over. |

* * *

# Shared Credentials Documented Elsewhere

Shared credential ownership belongs to this platform page. DATABASE\_URL is the documented active SQL connection setting. SQL\_PASSWORD and SQL\_CONNECTION\_STRING are reported unused/reserved by the implementation session; verify runtime, bootstrap, tests and deployment scripts at the integration commit before marking that claim code-verified. These names are not required provisioning inputs. Existing credentials/settings must not be deleted solely because this inventory reports no application reader. EMAIL\_PROVIDER\_API\_KEY and GEOIP\_API\_KEY remain legacy inventory entries on the Identity page pending consumer verification; their presence does not establish a current requirement or authorize provisioning a GeoIP secret.

# Rules

- Secrets come from the local secret store in Local and from the environment's own Azure Key Vault in DEV, QA, UAT and PROD. App Service settings hold Key Vault references, never copies of the value.

- Prefer Managed Identity to a stored credential wherever Azure supports it (Azure SQL, Cosmos DB, Key Vault, Storage).

- Key Vault secrets are read at startup. After changing one, restart the application.

- A secret must never appear in a log, trace, audit event or error message; error messages name the secret, never a value.

- Versioned keys (for example the Audit per-version keys) are listed on their module's Secret Config page.

## Environment verification and ownership —

All DEV/QA/UAT/PROD entries describe intended configuration, secret-reference locations or implementation-session inventory; none is confirmed against deployed settings by this page. Do not infer that an environment exists, that a setting is absent, or that a default is effective from "Same", "not set" or a placeholder URL. An authorized environment operator must record the environment, resource/slot, reviewed application commit, observation date and reviewer. Record observed versus intended values for non-secrets; for secrets record names/reference locations, reference resolution and access status only, never values. A read-only verification report does not authorize changing settings.

| Environment | Deployed verification |
| --- | --- |
| DEV | UNVERIFIED — resource existence and effective settings not established here |
| QA | UNVERIFIED — resource existence and effective settings not established here |
| UAT | UNVERIFIED — resource existence and effective settings not established here |
| PROD | UNVERIFIED — resource existence and effective settings not established here |
