---
pageId: "69500929"
title: "3.3.2.2. Non-Secret Config"
spaceKey: "MIDAS"
version: 11
lastModified: "2026-11-19T06:39:33.499Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/69500929/3.3.2.2.+Non-Secret+Config"
parentId: "69206035"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.2. Identity & Authentication"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.2.2. Non-Secret Config

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

notef8e13a2c2a5apanel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** Adds `IDENTITY_REACTIVATION_PASSWORD_LINK_TTL_HOURS` (Password Reset table). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index); not built.

# Approved runtime configuration baseline

Invitation expiry is 48 hours; invitation tokens are 32 random bytes. MFA OTP validity is 600 seconds, resend cooldown 30 seconds, max incorrect attempts 5 and max resends 5. The earlier 30-second OTP validity is superseded. Activation recovery window is 30 minutes, bounded by root challenge time.

Refresh cookie SameSite=Lax; explicitly configure CORS\_ORIGINS, Local http://localhost:5173. Signing and verification configuration, issuer and audience are mandatory at startup whenever authentication is enabled, including Local. Credentials/signing keys remain secrets; cloud provisioning uses Azure Key Vault.

First-release password change always revokes every session and refresh capability, including the current session. IDENTITY\_SESSION\_REVOKE\_OTHER\_ON\_PASSWORD\_CHANGE (the older USER\_CHOICE mode) is retired: it is removed from configuration, validation and .env.example, has no replacement variable, and a value left in an environment is ignored. Device revocation always revokes device-bound sessions.

Provision the exact endpoint limiter names/defaults, pagination/assignment caps and activation recovery setting in the linked shared decisions catalogue. These values apply initially to Local/DEV/QA/UAT/PROD and remain environment-configurable; do not infer they are deployed because the page is published.

* * *

|  |
| --- |

# Identity Non-Secret Runtime Configuration

These values are configurable and may differ by environment, but disclosure does not itself compromise security.

## General / Identity

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables Identity module |
| `IDENTITY_BASE_URL` | `http://localhost:3000` | DEV URL | QA URL | UAT URL | PROD URL | Identity API base URL where required |
| `IDENTITY_FRONTEND_URL` | `http://localhost:5173` | DEV URL | QA URL | UAT URL | PROD URL | Frontend base URL for activation/reset links |
| `IDENTITY_CORRELATION_ID_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables request correlation |

## Invitations

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_INVITATION_EXPIRY_HOURS` | `48` | `48` | `48` | `48` | `48` | Invitation validity |
| `IDENTITY_INVITATION_RESEND_COOLDOWN_SECONDS` | `30` | `30` | `30` | `30` | `30` | Minimum resend interval |
| `IDENTITY_INVITATION_MAX_RESENDS` | `5` | `5` | `5` | `5` | `5` | Maximum invitation resend attempts |
| `IDENTITY_INVITATION_TOKEN_BYTES` | `32` | `32` | `32` | `32` | `32` | Secure random token length |
| `IDENTITY_INVITATION_SINGLE_ACTIVE_TOKEN` | `true` | `true` | `true` | `true` | `true` | Supersedes older active invitation |

## Password Policy

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_PASSWORD_MIN_LENGTH` | `12` | `12` | `12` | `12` | `12` | Minimum password length |
| `IDENTITY_PASSWORD_MAX_LENGTH` | `128` | `128` | `128` | `128` | `128` | Maximum password length |
| `IDENTITY_PASSWORD_REQUIRE_UPPERCASE` | `true` | `true` | `true` | `true` | `true` | Require uppercase |
| `IDENTITY_PASSWORD_REQUIRE_LOWERCASE` | `true` | `true` | `true` | `true` | `true` | Require lowercase |
| `IDENTITY_PASSWORD_REQUIRE_NUMBER` | `true` | `true` | `true` | `true` | `true` | Require number |
| `IDENTITY_PASSWORD_REQUIRE_SPECIAL` | `true` | `true` | `true` | `true` | `true` | Require special character |
| `IDENTITY_PASSWORD_HISTORY_COUNT` | `3` | `3` | `3` | `3` | `3` | Number of previous passwords checked |
| `IDENTITY_PASSWORD_DISALLOW_EMAIL` | `true` | `true` | `true` | `true` | `true` | Prevent email-derived passwords |
| `IDENTITY_PASSWORD_DISALLOW_NAME` | `true` | `true` | `true` | `true` | `true` | Prevent name-derived passwords |

## Password Hashing

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_PASSWORD_HASH_ALGORITHM` | `argon2id` | `argon2id` | `argon2id` | `argon2id` | `argon2id` | Approved password hash algorithm |
| `IDENTITY_ARGON2_MEMORY_KB` | `65536` | `65536` | `65536` | `65536` | `65536` | Argon2 memory cost |
| `IDENTITY_ARGON2_ITERATIONS` | `3` | `3` | `3` | `3` | `3` | Argon2 iterations |
| `IDENTITY_ARGON2_PARALLELISM` | `1` | `1` | `1` | `1` | `1` | Argon2 parallelism |
| `IDENTITY_PASSWORD_PEPPER_VERSION` | `v1` | `v1` | `v1` | `v1` | `v1` | Pepper version reference |

## MFA

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_MFA_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables MFA |
| `IDENTITY_MFA_DEFAULT_CHANNEL` | `EMAIL` | `EMAIL` | `EMAIL` | `EMAIL` | `EMAIL` | Default MFA channel |
| `IDENTITY_MFA_OTP_LENGTH` | `6` | `6` | `6` | `6` | `6` | OTP length |
| `IDENTITY_MFA_OTP_EXPIRY_SECONDS` | `600` | `600` | `600` | `600` | `600` | 10-minute validity |
| `IDENTITY_MFA_RESEND_COOLDOWN_SECONDS` | `30` | `30` | `30` | `30` | `30` | Resend cooldown |
| `IDENTITY_MFA_MAX_ATTEMPTS` | `5` | `5` | `5` | `5` | `5` | Verification attempt limit |
| `IDENTITY_MFA_MAX_RESENDS` | `5` | `5` | `5` | `5` | `5` | Resend limit |
| `IDENTITY_MFA_INVALIDATE_PREVIOUS_ON_RESEND` | `true` | `true` | `true` | `true` | `true` | Invalidates previous OTP |
| `IDENTITY_STEP_UP_MFA_MAX_AGE_MINUTES` | `15` | `15` | `15` | `15` | `15` | Maximum age of a successful MFA verification that may satisfy a step-up MFA requirement before a new MFA challenge is required |

## Login / Lockout

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_LOGIN_MAX_FAILED_ATTEMPTS` | `5` | `5` | `5` | `5` | `5` | Consecutive account failure threshold |
| `IDENTITY_LOGIN_LOCKOUT_MINUTES` | `30` | `30` | `30` | `30` | `30` | Temporary lock duration |
| `IDENTITY_LOGIN_FAILURE_WINDOW_MINUTES` | `15` | `15` | `15` | `15` | `15` | Failure-analysis window |
| `IDENTITY_LOGIN_RATE_LIMIT_PER_IP` | `20` | `20` | `20` | `20` | `20` | Login requests allowed per IP/window |
| `IDENTITY_LOGIN_RATE_LIMIT_PER_IDENTIFIER` | `10` | `10` | `10` | `10` | `10` | Login requests allowed per login identifier |
| `IDENTITY_LOGIN_RATE_LIMIT_WINDOW_SECONDS` | `60` | `60` | `60` | `60` | `60` | Rate-limit window |
| `IDENTITY_LOGIN_IDENTIFIER_HMAC_ALGORITHM` | `SHA256` | `SHA256` | `SHA256` | `SHA256` | `SHA256` | Identifier HMAC algorithm |
| `IDENTITY_LOGIN_IDENTIFIER_HMAC_KEY_VERSION` | `v1` | `v1` | `v1` | `v1` | `v1` | Identifier HMAC key version |

## Sessions

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_SESSION_IDLE_TIMEOUT_MINUTES` | `30` | `30` | `30` | `30` | `30` | Idle timeout |
| `IDENTITY_SESSION_ABSOLUTE_TIMEOUT_HOURS` | `24` | `24` | `24` | `24` | `24` | Maximum session lifetime |
| `IDENTITY_SESSION_ACTIVITY_UPDATE_INTERVAL_SECONDS` | `300` | `300` | `300` | `300` | `300` | Frequency for persisting activity updates |
| `IDENTITY_SESSION_ALLOW_MULTIPLE_DEVICES` | `true` | `true` | `true` | `true` | `true` | Allows concurrent devices |
| `IDENTITY_SESSION_REVOKE_ALL_ON_PASSWORD_RESET` | `true` | `true` | `true` | `true` | `true` | Revokes all sessions after reset |
| `IDENTITY_SESSION_REVOKE_OTHER_ON_PASSWORD_CHANGE` | `USER_CHOICE` | `USER_CHOICE` | `USER_CHOICE` | `USER_CHOICE` | `USER_CHOICE` | **Retired, historical; do not provision.** Not read. Change Password always revokes every session and refresh token, including the current one. USER\_CHOICE cells are retained only as history. |

## Access Tokens

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_ACCESS_TOKEN_TTL_MINUTES` | `10` | `10` | `10` | `10` | `10` | Access token lifetime |
| `IDENTITY_ACCESS_TOKEN_ISSUER` | `identity-local` | `identity-dev` | `identity-qa` | `identity-uat` | `identity-prod` | JWT issuer |
| `IDENTITY_ACCESS_TOKEN_AUDIENCE` | `insightbox-local` | `insightbox-dev` | `insightbox-qa` | `insightbox-uat` | `insightbox-prod` | JWT audience |
| `IDENTITY_ACCESS_TOKEN_SIGNING_ALGORITHM` | `RS256` | `RS256` | `RS256` | `RS256` | `RS256` | JWT signing algorithm |
| `IDENTITY_ACCESS_TOKEN_SIGNING_KEY_ID` | `local-v1` | `dev-v1` | `qa-v1` | `uat-v1` | `prod-v1` | Key identifier |

## Refresh Token

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_REFRESH_TOKEN_TTL_DAYS` | `30` | `30` | `30` | `30` | `30` | Refresh token lifetime |
| `IDENTITY_REFRESH_TOKEN_BYTES` | `64` | `64` | `64` | `64` | `64` | Raw token entropy/size |
| `IDENTITY_REFRESH_TOKEN_ROTATION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables token rotation |
| `IDENTITY_REFRESH_TOKEN_REUSE_DETECTION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Detects reuse |
| `IDENTITY_REFRESH_TOKEN_REVOKE_FAMILY_ON_REUSE` | `true` | `true` | `true` | `true` | `true` | Revokes token family on reuse |
| `IDENTITY_REFRESH_TOKEN_HASH_ALGORITHM` | `SHA256` | `SHA256` | `SHA256` | `SHA256` | `SHA256` | Refresh-token hash |

## Refresh Cookie

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_REFRESH_COOKIE_NAME` | `ib_refresh` | `ib_refresh` | `ib_refresh` | `ib_refresh` | `ib_refresh` | Cookie name |
| `IDENTITY_REFRESH_COOKIE_HTTP_ONLY` | `true` | `true` | `true` | `true` | `true` | Prevents JS access |
| `IDENTITY_REFRESH_COOKIE_SECURE` | `false`\* | `true` | `true` | `true` | `true` | HTTPS-only cookie |
| `IDENTITY_REFRESH_COOKIE_SAME_SITE` | `Lax` | `Lax` | `Lax` | `Lax` | `Lax` | CSRF-related cookie policy |
| `IDENTITY_REFRESH_COOKIE_PATH` | `/api/v1/identity/token/refresh` | Same | Same | Same | Same | Restricts cookie path |

`*` Local may also use `true` if local HTTPS is enabled.

## Password Reset

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_PASSWORD_RESET_TOKEN_TTL_MINUTES` | `15` | `15` | `15` | `15` | `15` | Reset token lifetime for purpose FORGOT\_PASSWORD. Reactivation links (purpose ACCOUNT\_REACTIVATION) use IDENTITY\_REACTIVATION\_PASSWORD\_LINK\_TTL\_HOURS. |
| `IDENTITY_REACTIVATION_PASSWORD_LINK_TTL_HOURS` | `24` | `24` | `24` | `24` | `24` | Release 1 (2026-10-28), new: lifetime of the set-new-password link sent on Reactivate User (ACTIVE\_RESTORE), purpose ACCOUNT\_REACTIVATION. Integer 1–72, default 24; stored per request. Config key identity.reactivation.passwordLinkTtlHours. |
| `IDENTITY_PASSWORD_RESET_TOKEN_BYTES` | `32` | `32` | `32` | `32` | `32` | Reset token entropy |
| `IDENTITY_PASSWORD_RESET_MAX_ATTEMPTS` | `5` | `5` | `5` | `5` | `5` | Max attempts |
| `IDENTITY_PASSWORD_RESET_SINGLE_ACTIVE_REQUEST` | `true` | `true` | `true` | `true` | `true` | Supersedes prior request |
| `IDENTITY_PASSWORD_RESET_REVOKE_SESSIONS` | `true` | `true` | `true` | `true` | `true` | Revokes sessions after recovery |
| `IDENTITY_PASSWORD_RESET_AUTO_LOGIN` | `false` | `false` | `false` | `false` | `false` | Prevents automatic login after reset |
| `IDENTITY_PASSWORD_RESET_RATE_LIMIT_PER_USER` | `3` | `3` | `3` | `3` | `3` | Request limit |
| `IDENTITY_PASSWORD_RESET_RATE_WINDOW_MINUTES` | `15` | `15` | `15` | `15` | `15` | Rate-limit window |
| `IDENTITY_PASSWORD_RESET_RATE_LIMIT_PER_IP` | `20` | `20` | `20` | `20` | `20` |  |
| `IDENTITY_PASSWORD_RESET_RATE_LIMIT_PER_IDENTIFIER` | `3` | `3` | `3` | `3` | `3` |  |

## Device / Location

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_DEVICE_TRACKING_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables recognized-device tracking |
| `IDENTITY_DEVICE_TRUST_ENABLED` | `false` | `false` | `false` | `false` | `false` | Reserved for future trusted-device policy |
| `IDENTITY_NOTIFY_NEW_DEVICE_LOGIN` | `true` | `true` | `true` | `true` | `true` | Sends new-device alert |
| `IDENTITY_DEVICE_REVOKE_SESSIONS_ON_REVOKE` | `true` | `true` | `true` | `true` | `true` | **Retired, historical; do not provision (D4, 15 October 2026).** Not read. Device revocation always revokes device-bound sessions, refresh capability, bound pending LOGIN contexts and push registrations. A value left in an environment is ignored and cannot disable the cascade. |
| `IDENTITY_DEVICE_CAPTURE_USER_AGENT` | `true` | `true` | `true` | `true` | `true` | Captures UA |
| `IDENTITY_DEVICE_CAPTURE_IP` | `true` | `true` | `true` | `true` | `true` | Captures server-observed IP |
| `IDENTITY_GEOLOCATION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables supported geolocation |
| `IDENTITY_IP_GEOLOCATION_ENABLED` | `false` | `true` | `true` | `true` | `true` | Enables GeoIP |
| `IDENTITY_PRECISE_LOCATION_REQUIRED` | `false` | `false` | `false` | `false` | `false` | Precise location is not mandatory |
| `IDENTITY_STORE_LOCATION_ACCURACY` | `true` | `true` | `true` | `true` | `true` | Stores accuracy where provided |

## Push / Notifications

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_PUSH_ENABLED` | `false` | `true` | `true` | `true` | `true` | Enables push registration/delivery |
| `IDENTITY_PUSH_PROVIDER` | `FCM` | `FCM` | `FCM` | `FCM` | `FCM` | Push provider |
| `IDENTITY_PUSH_TOKEN_ENCRYPTION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Encrypts push tokens at rest |
| `IDENTITY_PUSH_TOKEN_ENCRYPTION_KEY_VERSION` | `v1` | `v1` | `v1` | `v1` | `v1` | Encryption key version |
| `IDENTITY_FCM_PROJECT_ID` | `local-test` | DEV project | QA project | UAT project | PROD project | FCM project |

## Login Attempts / Retention

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_LOGIN_ATTEMPT_RETENTION_DAYS` | `30` | `30` | `90` | `90` | `TBD` | SQL operational retention; PROD requires security/compliance approval |
| `IDENTITY_LOGIN_ATTEMPT_CLEANUP_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables cleanup |
| `IDENTITY_LOGIN_ATTEMPT_CLEANUP_BATCH_SIZE` | `1000` | `1000` | `1000` | `1000` | `5000` | Cleanup batch size |

## Identity discovery read limits

| Key | Local | Dev | QA | UAT | Prod | Meaning |
| --- | --- | --- | --- | --- | --- | --- |
| IDENTITY\_DISCOVERY\_RATE\_LIMIT\_PER\_IP | 120 | 120 | 120 | 120 | 120 | All Identity discovery routes; public password policy is IP-only |
| IDENTITY\_DISCOVERY\_RATE\_LIMIT\_PER\_USER | 60 | 60 | 60 | 60 | 60 | Authenticated invitation/configuration discovery only |
| IDENTITY\_DISCOVERY\_RATE\_LIMIT\_WINDOW\_SECONDS | 60 | 60 | 60 | 60 | 60 | Fixed distributed counter window |

Positive integers validated at startup. Shared SQL-backed atomic per-route IP and authenticated-user counters; IP precedes authentication and user quota follows validation. Public password policy performs no user lookup. Return 429/1076 plus rounded-up Retry-After (minimum 1). Never derive keys from raw tokens, emails or client-controlled identity headers. These exact suffixes are the documentation contract; reconcile any different implemented names before merge.

## Session, device and logout endpoint limits

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_SESSION_LIST_RATE_LIMIT_PER_IP` / `_PER_USER` / `_WINDOW_SECONDS` | `120` / `60` / `60` | same | same | same | same | List Active Sessions; 429/1062 |
| `IDENTITY_SESSION_REVOKE_RATE_LIMIT_PER_IP` / `_PER_USER` / `_WINDOW_SECONDS` | `30` / `10` / `60` | same | same | same | same | Revoke Session; 429/1065 |
| `IDENTITY_DEVICE_LIST_RATE_LIMIT_PER_IP` / `_PER_USER` / `_WINDOW_SECONDS` | `120` / `60` / `60` | same | same | same | same | List Recognized Devices; 429/1067 |
| `IDENTITY_DEVICE_REVOKE_RATE_LIMIT_PER_IP` / `_PER_USER` / `_WINDOW_SECONDS` | `30` / `10` / `60` | same | same | same | same | Revoke Device; 429/1070 |
| `IDENTITY_LOGOUT_OTHERS_RATE_LIMIT_PER_IP` / `_PER_USER` / `_WINDOW_SECONDS` | `30` / `10` / `60` | same | same | same | same | Logout All Other Sessions; 429/1024 (D7) |
| `IDENTITY_LOGOUT_ALL_RATE_LIMIT_PER_IP` / `_PER_USER` / `_WINDOW_SECONDS` | `30` / `10` / `60` | same | same | same | same | Logout All Sessions; 429/1027 (D7) |

These are distributed, per-route limits. Every 429 carries a rounded-up Retry-After (minimum 1). They apply in addition to the global throttler.

## Push token registration endpoint limits, approved 2026-11-19 (3.5.1.30, 3.5.1.31)

New, non-secret, the same in every environment unless an environment needs a different value. Each route applies both a per-IP and a per-user limit over one window; a refusal returns 429 with Retry-After (1089 for registration, 1091 for removal).

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `IDENTITY_PUSH_TOKEN_REGISTER_RATE_LIMIT_PER_IP` | 60 | 60 | 60 | 60 | 60 | Register Push Token requests per client IP per window. |
| `IDENTITY_PUSH_TOKEN_REGISTER_RATE_LIMIT_PER_USER` | 20 | 20 | 20 | 20 | 20 | Register Push Token requests per user per window (app start and token refresh each call it). |
| `IDENTITY_PUSH_TOKEN_REGISTER_RATE_LIMIT_WINDOW_SECONDS` | 60 | 60 | 60 | 60 | 60 | Window length in seconds. |
| `IDENTITY_PUSH_TOKEN_REMOVE_RATE_LIMIT_PER_IP` | 30 | 30 | 30 | 30 | 30 | Unregister Push Token requests per client IP per window. |
| `IDENTITY_PUSH_TOKEN_REMOVE_RATE_LIMIT_PER_USER` | 10 | 10 | 10 | 10 | 10 | Unregister Push Token requests per user per window. |
| `IDENTITY_PUSH_TOKEN_REMOVE_RATE_LIMIT_WINDOW_SECONDS` | 60 | 60 | 60 | 60 | 60 | Window length in seconds. |

Existing push settings are unchanged: `IDENTITY_PUSH_TOKEN_ENCRYPTION_ENABLED` (must stay true), `IDENTITY_PUSH_TOKEN_ENCRYPTION_KEY_VERSION`, `IDENTITY_PUSH_TOKEN_ENCRYPTION_KEY_RETAINED_VERSIONS`. The secret `IDENTITY_PUSH_TOKEN_ENCRYPTION_KEY` (and its per-version keys) stays in the environment's Key Vault (3.3.2.3). Firebase sender settings are on 3.3.10.2 and 3.3.10.3.
