---
pageId: "126451749"
title: "3.3.1.1. Platform Non-Secret Config"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-26T03:57:22.879Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/126451749/3.3.1.1.+Platform+Non-Secret+Config"
parentId: "69107713"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.1. Global"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.1.1. Platform Non-Secret Config

> **Info**
>
> Documented 2026-10-23 from the repository (`src/config/env.validation.ts`, `src/config/configuration.ts`, `.env.example`, `docs/deployment/azure-environment-setup.md`). These variables are shared by every module and were previously described only in the repository. Values marked "Same" repeat the documented Local/default value as an intended setting only. "Not set" means the reviewed code/default or runbook specifies no value; it is not evidence that a deployed setting is absent. Documentation is not deployment evidence.

# Platform Non-Secret Runtime Configuration

These values are configurable and may differ by environment, but disclosure does not itself compromise platform security. They are not owned by any one module. Module-specific variables live on 3.3.2.2 (Identity), 3.3.3.2 (Authorization), 3.3.4.2 (User Management), 3.3.5.2 (Tenant Management), 3.3.10.2 (Notifications), 3.3.11.2 (Audit), 3.3.12.2 (Sales CRM) and 3.3.13.2 (Approvals). Secret values are on 3.3.1.2. Platform Secret Config.

* * *

# Runtime and HTTP

| Variable | Local | DEV (intended; unverified) | QA (intended; unverified) | UAT (intended; unverified) | PROD (intended; unverified) | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NODE_ENV` | `local` | `dev` | `qa` | `uat` | `prod` | Active environment. Valid: local, dev, qa, uat, prod, test (Jest only). Default local. When WEBSITE\_SITE\_NAME exists (Azure App Service) it is required and must be dev, qa, uat or prod; startup is refused otherwise rather than starting with local defaults. |
| `WEBSITE_SITE_NAME` | not set | set by App Service | set by App Service | set by App Service | set by App Service | Platform-provided; never set by hand. Its presence marks an Azure-hosted instance and triggers the NODE\_ENV check. |
| `PORT` | `3000` | Same | Same | Same | Same | HTTP listen port (valid port number, default 3000). On App Service the runbook also sets the platform setting WEBSITES\_PORT=3000. |
| `APP_URL` | `http://localhost:5173` (default) | Web app URL | Web app URL | Web app URL | Web app URL | Public base URL of the web application (http or https URI). Identity builds its email links on it and Notifications renders it as {{appUrl}}. Required in a deployed environment. Supersedes IDENTITY\_FRONTEND\_URL. |
| `LOG_LEVEL` | `info` (default) | Same | Same | Same | Same | pino level: fatal, error, warn, info, debug, trace or silent. Unset means info. |
| `CORS_ORIGINS` | `http://localhost:5173` (default in Local) | Web origin plus API origin | Web origin plus API origin | Web origin plus API origin | Web origin only | Comma-separated browser origins allowed to call the API with credentials; also the origins TrustedOriginGuard accepts on Web cookie flows. Outside Local an unset value trusts no origin (CORS disabled, cookie flows refuse browser requests). The API origin is added in dev, qa and uat only so Swagger UI works; never in prod. |
| `REQUEST_BODY_LIMIT` | `1mb` | Same | Same | Same | Same | Largest accepted JSON or urlencoded body, bytes-library syntax (pattern digits followed by b, kb or mb). Over the limit returns 413 / 0003. Some routes carry their own smaller cap. |
| `SHUTDOWN_GRACE_PERIOD_MS` | `10000` | Same | Same | Same | Same | After SIGTERM or SIGINT readiness turns 503 at once and in-flight requests get this long to finish. Integer 0 to 120000. |
| `THROTTLE_LIMIT` | `100` | Same | Same | Same | Same | Global per-client request limit per window (positive integer). Routes with their own budget are limited separately. |
| `THROTTLE_TTL_SECONDS` | `60` | Same | Same | Same | Same | Window length, in seconds, for THROTTLE\_LIMIT (positive integer). |

* * *

# Azure Services (Key Vault, App Configuration, Telemetry)

| Variable | Local | DEV (intended; unverified) | QA (intended; unverified) | UAT (intended; unverified) | PROD (intended; unverified) | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AZURE_KEY_VAULT_URL` | not set | DEV vault URL | QA vault URL | UAT vault URL | PROD vault URL | URI of the Key Vault the environment reads secrets from. Unset means no Key Vault configured (not an error). When set, secrets are read at startup, so a changed secret needs a restart. |
| `KEY_VAULT_READ_MAX_ATTEMPTS` | `3` | Same | Same | Same | Same | Attempts at reading a Key Vault secret that fails for a reason other than not found, before startup fails. Integer 1 to 10. |
| `KEY_VAULT_READ_RETRY_DELAY_MS` | `1000` | Same | Same | Same | Same | Delay before the first retry; each later retry waits proportionally longer. Integer 0 to 60000. |
| `AZURE_APP_CONFIGURATION_ENDPOINT` | not set | not set | not set | not set | not set | URI of an Azure App Configuration store. When set the application loads its settings at startup using DefaultAzureCredential. Unset loads nothing. |
| `APPLICATIONINSIGHTS_CONNECTION_STRING` | not set | Application Insights connection string | Same pattern | Same pattern | Same pattern | When set, traces export to Application Insights; unset falls back to a console exporter. Set as a plain App Service setting by the runbook. Classified as non-secret telemetry routing configuration. The instrumentation key identifies the ingestion resource; it is not an authentication credential. Any separate authenticated-ingestion credential remains secret. See [Microsoft documentation](https://learn.microsoft.com/en-us/azure/azure-monitor/app/connection-strings). |
| `OTEL_SERVICE_NAME` | `brownbox-node-blueprint` (default) | `brownbox-node-blueprint-dev` | `brownbox-node-blueprint-qa` | `brownbox-node-blueprint-uat` | `brownbox-node-blueprint-prod` | OpenTelemetry service name. The application only sets the default when the platform has not supplied one. |

* * *

# SQL Database (shared/database)

The connection string DATABASE\_URL is a secret (see 3.3.1.2).

| Variable | Local | DEV (intended; unverified) | QA (intended; unverified) | UAT (intended; unverified) | PROD (intended; unverified) | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `DATABASE_TRANSACTION_TIMEOUT_MS` | `15000` | Same | Same | Same | Same | How long an interactive transaction may run before it is rolled back. Integer 1000 to 120000. |
| `DATABASE_TRANSACTION_MAX_WAIT_MS` | `5000` | Same | Same | Same | Same | How long to wait for a connection to start a transaction. Integer 100 to 60000. |
| `DATABASE_LOCK_TIMEOUT_MS` | `5000` | Same | Same | Same | Same | How long an application lock waits. Must be below the transaction timeout (the configured one, or 15000 when unset); startup is refused otherwise. |

* * *

# Scheduled Jobs (shared/jobs)

| Variable | Local | DEV (intended; unverified) | QA (intended; unverified) | UAT (intended; unverified) | PROD (intended; unverified) | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `JOBS_ENABLED` | `true` | `true` | `true` | `true` | `true` | Whether this instance runs scheduled jobs. false stops this instance running any job (another instance may). Defaults to false under NODE\_ENV=test only. Each job's own switch and interval live in its module. |
| `JOB_LEASE_SECONDS` | `300` | Same | Same | Same | Same | How long a claimed run holds its job (row in scheduled\_job\_leases) before another instance may take it over. Integer 30 to 3600. Must exceed AUDIT\_GEOIP\_DOWNLOAD\_TIMEOUT\_SECONDS where the GeoIP refresh is enabled (PO decision: 600 there). |

* * *

# Cosmos DB Client (shared/cosmos)

One client serves every Cosmos database (Audit and Tenant data staging). These client-level settings supersede AUDIT\_COSMOS\_PREFERRED\_REGION, AUDIT\_COSMOS\_REQUEST\_TIMEOUT\_SECONDS and AUDIT\_COSMOS\_MAX\_RETRY\_ATTEMPTS: those old names are still recognised only when blank; a startup with a value in any of them is refused with a message naming the new variable. Credentials are on 3.3.1.2.

| Variable | Local | DEV (intended; unverified) | QA (intended; unverified) | UAT (intended; unverified) | PROD (intended; unverified) | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `COSMOS_ENDPOINT` | `http://localhost:8081` (emulator, optional) | Account endpoint | Account endpoint | Account endpoint | Account endpoint | URI of the Cosmos DB account. Unset means no Cosmos DB configured; local development and CI without it stay functional. |
| `COSMOS_PREFERRED_REGION` | empty | Environment region | Environment region | Environment region | PROD Azure region | Azure region to prefer for reads, if any. |
| `COSMOS_REQUEST_TIMEOUT_SECONDS` | `30` | Same | Same | Same | Same | Per-request timeout in seconds (positive integer). |
| `COSMOS_MAX_RETRY_ATTEMPTS` | `5` | Same | Same | Same | Same | SDK retries on throttling (429) before failing (integer, 0 or more). |

* * *

# Feature Flags

| Variable | Local | DEV (intended; unverified) | QA (intended; unverified) | UAT (intended; unverified) | PROD (intended; unverified) | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `FEATURE_<NAME>` | per flag | per flag | per flag | per flag | per flag | Any variable beginning FEATURE\_ becomes the flag NAME; it is true only when the value is the text true (case-insensitive), otherwise false. Read through FeatureFlagsService. No flag is defined by default. |

* * *

# Super Admin Bootstrap (CLI only)

Read only by the bootstrap command (pnpm bootstrap:super-admin and its validate mode), never by the running application. The initial password is on 3.3.1.2. See 3.7.8 and 3.7.8.1.

| Variable | Local | DEV (intended; unverified) | QA (intended; unverified) | UAT (intended; unverified) | PROD (intended; unverified) | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `BOOTSTRAP_SUPER_ADMIN_EMAIL` | example local address | Designated administrator | Designated administrator | Designated administrator | Designated administrator | Email of the first Super Admin (valid email, maximum 320 characters). |
| `BOOTSTRAP_SUPER_ADMIN_FIRST_NAME` | example | Designated | Designated | Designated | Designated | First name (maximum 100 characters). |
| `BOOTSTRAP_SUPER_ADMIN_LAST_NAME` | example | Designated | Designated | Designated | Designated | Last name (maximum 100 characters). |

* * *

# Values Intentionally Not Included

Secrets and credential-bearing values (DATABASE\_URL, SQL\_PASSWORD, SQL\_CONNECTION\_STRING, COSMOS\_KEY, COSMOS\_CONNECTION\_STRING, EMAIL\_PROVIDER\_API\_KEY, GEOIP\_API\_KEY, BOOTSTRAP\_SUPER\_ADMIN\_INITIAL\_PASSWORD) are on 3.3.1.2. Platform Secret Config. Shared code constants (page size, timezone, headers, vocabularies) are on 3.3.1. Global.

## Environment verification and ownership —

All DEV/QA/UAT/PROD entries describe intended configuration, secret-reference locations or implementation-session inventory; none is confirmed against deployed settings by this page. Do not infer that an environment exists, that a setting is absent, or that a default is effective from "Same", "not set" or a placeholder URL. An authorized environment operator must record the environment, resource/slot, reviewed application commit, observation date and reviewer. Record observed versus intended values for non-secrets; for secrets record names/reference locations, reference resolution and access status only, never values. A read-only verification report does not authorize changing settings.

| Environment | Deployed verification |
| --- | --- |
| DEV | UNVERIFIED — resource existence and effective settings not established here |
| QA | UNVERIFIED — resource existence and effective settings not established here |
| UAT | UNVERIFIED — resource existence and effective settings not established here |
| PROD | UNVERIFIED — resource existence and effective settings not established here |
