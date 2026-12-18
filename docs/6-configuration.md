# 6. Configuration reference

---

## `.env`: all variables

`.env` is never committed. Copy it from `.env.example`. `npm run config:check` shows what is missing.

### General

| Variable | Example | Meaning |
|---|---|---|
| `ENV` | `dev` | `dev`, `stage` or `prod`. With `prod`, `@destructive` tests are skipped. |
| `APP_PROFILE` | `banking` | folder under `config/apps/` that describes the app (InsightBox lives in `banking/`) |
| `BASE_API_URL` | `https://api.dev.example.com` | the API under test, no trailing `/` |
| `API_ORIGIN` | `https://dev.app.example.com` | sent as the `Origin` header; login refuses requests without it (`403 / 0005`) |

### Test users (one set per role)

| Variable | Meaning |
|---|---|
| `<PREFIX>_USERNAME`, `<PREFIX>_PASSWORD` | the role's test user. Missing → that role's tests are skipped. |
| `<PREFIX>_EMAIL` | optional: the address the role's OTP email goes to (filters the shared mailbox) |
| `<PREFIX>_DEVICE_ID` | optional: the `clientDeviceId` sent at login (default: a stable value from the username) |

Prefixes: `SUPER_ADMIN`, `SALES_HEAD`, `SALES_MANAGER`, `SALES_EXECUTIVE`.

### Optional users and tokens for some auth tests

| Variable | Used by |
|---|---|
| `LOCKOUT_USERNAME`, `LOCKOUT_PASSWORD` | AUTH-API-003, AUTH-API-014. A **throwaway** user that may get locked. Never a role user. |
| `EXPIRED_SESSION_TOKEN` | AUTH-API-032. An access token that has expired (dev tokens live 24 h). |

### OTP mailbox

| Variable | Example | Meaning |
|---|---|---|
| `OTP_SOURCE` | `imap` | `imap` = read the email; `static` = use `OTP_STATIC_VALUE` (only for environments with a fixed OTP) |
| `IMAP_HOST`, `IMAP_PORT`, `IMAP_SECURE` | `imap.gmail.com`, `993`, `true` | mail server |
| `IMAP_USER`, `IMAP_PASSWORD` | | mailbox login. For Gmail use an **app password**. |
| `IMAP_MAILBOX` | `INBOX` | the **folder name**, not the email address |
| `OTP_FROM_FILTER` | `no-reply@...` | only emails from this sender |
| `OTP_SUBJECT_FILTER` | `verification code\|sensitive action` | part of the subject; several subjects separated by `\|` |
| `OTP_REGEX` | `\b(\d{6})\b` | how to find the code; the first group is the code |
| `OTP_WAIT_TIMEOUT_SECONDS`, `OTP_POLL_INTERVAL_SECONDS` | `90`, `5` | how long and how often to check for the email |

### Session cache

| Variable | Default | Meaning |
|---|---|---|
| `AUTH_STORAGE_PATH` | `runtime/session.json` | where sessions are saved between runs |
| `SESSION_EXPIRY_SKEW_SECONDS` | `120` | log in again this many seconds before the session expires |
| `FRESH_TOKEN_EXPIRY_SKEW_SECONDS` | `60` | the same for recent MFA |

### Sources (only to generate tests)

| Variable | Meaning |
|---|---|
| `SWAGGER_URL` | the raw spec (JSON or YAML), e.g. `/v3/api-docs`, not the Swagger UI page |
| `SWAGGER_AUTH_HEADER` | optional, e.g. `Authorization: Bearer xyz` if the spec is protected |
| `CONFLUENCE_BASE_URL` | e.g. `https://your-site.atlassian.net/wiki` |
| `CONFLUENCE_PARENT_PAGE_ID` | parent page ID(s), comma-separated. Each page and **all** its children are fetched. |
| `CONFLUENCE_EMAIL`, `CONFLUENCE_API_TOKEN` | Confluence Cloud login |
| `CONFLUENCE_AUTH_TOKEN` | Confluence Data Center/Server only (leave empty on Cloud) |

---

## The app profile folder: `config/apps/banking/`

This folder is the **only** place that describes InsightBox. Everything else is generic.

| File | What it holds | Who changes it |
|---|---|---|
| `app.profile.ts` | modules, roles, auth settings, sensitive endpoints, BRD tree settings | `npm run modules:apply` + you |
| `auth.flows.ts` | the login and step-up steps (TypeScript) | only when the login API changes |
| `domain-notes.md` | API conventions and **facts confirmed by the API team** (they override the BRD) | you, when the team confirms something |
| `test-data.rules.json` | how to build test data (`QA` prefixes, emails, codes) | rarely |

### Important settings in `app.profile.ts`

| Setting | Meaning |
|---|---|
| `modules` | each module: `key` (folder name), `title`, which Swagger tags/paths belong to it, which BRD pages |
| `roles` | the 4 roles and the default one |
| `auth.session` | the login flow, and the answer that means "session expired" (`401` + `1020`) |
| `auth.freshToken` | the step-up flow, how long recent MFA lasts (15 min), the answer that means "MFA too old" (`403` + `2009`) |
| `auth.otpTriggers` | endpoints that send an OTP email |
| `sensitiveEndpoints` | endpoints that need recent MFA (filled by `modules:apply` from the spec) |
| `defaultHeaders` | headers sent on every request (`Origin`) |
| `errorCodeField` | the field with the API's error code (`appCode`) |
| `brdTree.excludeTitlePatterns` | BRD pages to skip (with their children): archive, meeting notes, ... |
| `brdTree.maxDepth` | how deep to follow child pages (10) |

### Modules and BRD mapping

Each Swagger endpoint and each BRD page belongs to a module. That is how the generator knows which
pages to read for which endpoints. Set it up (and refresh it when the BRD grows):

```bash
npm run fetch:swagger
npm run fetch:brd
npm run modules:suggest     # preview: modules, BRD page mapping, sensitive endpoints. Changes nothing.
npm run modules:apply       # write it into app.profile.ts (backup in .work/), re-fetch, re-check
npm run modules:check       # after you edit the profile by hand: what still needs fixing
```

- A page that mentions a module's API paths is mapped to that module automatically.
- You can force pages with `brd.pageIds` or exclude them with `brd.excludePageIds`. Your manual
  choices are kept by `modules:apply`.
- Unmapped general pages (error codes, glossary, overviews) are fine.

---

## Adding another app

The framework is not tied to InsightBox. To test another API:

1. Copy `config/apps/banking/` to `config/apps/<new-app>/`.
2. Change `app.profile.ts`: modules, roles, auth settings, error code field.
3. Rewrite `auth.flows.ts`: a `login` function that returns `{ token, expiresAt }`, and `stepUp` if
   the app has it.
4. Write the auth tests in `tests/api/<auth-module>/` and `tests/e2e/<auth-module>/`.
5. Set `APP_PROFILE=<new-app>` in `.env`, then `npm run config:check` and `npm run verify`.

No code under `src/` needs to change.
