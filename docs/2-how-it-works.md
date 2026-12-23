# 2. How it works

This page explains the whole framework in plain words. You don't need it to run tests, but it helps
when something surprises you.

---

## The big picture

```
            ON YOUR COMPUTER (local only)                          IN CI (GitHub Actions)   
 ┌─────────────────────────────────────────────────┐        ┌────────────────────────────┐
 │  Swagger (API spec) ─┐                          │        │                            │
 │                      ├─► Claude Code writes     │  git   │  Playwright runs the       │
 │  Confluence BRD ─────┘   .spec.ts test files ───┼──────► │  committed .spec.ts files  │
 │                                                 │ commit │  and gives a report        │
 │  You review, run and commit them                │        │                            │
 └─────────────────────────────────────────────────┘        └────────────────────────────┘
```

- **Writing tests happens only on your computer.** Claude reads the API spec (Swagger) and the
  requirements (BRD pages from Confluence) and writes test files. You review and commit them.
- **CI only runs the committed tests.** It never fetches sources and never writes tests.
- Every test is a normal **Playwright** TypeScript file (`.spec.ts`). You can read, run and debug it
  like any Playwright test.

---

## The four building blocks

| Block | File(s) | In one sentence |
|---|---|---|
| **Your secrets** | `.env` | Who you are: API address, test users, mailbox login. Never committed. |
| **The app description** | `config/apps/banking/app.profile.ts` | What the app is: modules, roles, which endpoints are sensitive, which error codes mean what. (The folder is still called `banking` from the original example; it describes InsightBox.) |
| **How to log in** | `config/apps/banking/auth.flows.ts` | The login steps and the step-up steps, written once. |
| **The tests** | `tests/api/<module>/*.spec.ts`, `tests/e2e/<module>/*.spec.ts` | What to check. |

Everything else (`src/`, `scripts/`) is generic helper code. You normally don't touch it.

---

## What happens when you run tests

Playwright splits the tests into four groups, called **projects** (see `playwright.config.ts`):

| Project | Which files | When |
|---|---|---|
| `session-setup` | `tests/_setup/session.setup.ts` | **First.** Logs in every role that has credentials in `.env`, once. |
| `auth` | `tests/api/auth/`, `tests/e2e/auth/` | One test at a time: these tests test login itself. |
| `api` | every other `tests/api/<module>/` | After setup, in parallel. |
| `e2e` | every other `tests/e2e/<module>/` | After setup, in parallel. |

```
npm run test:ci
   │
   ├─► session-setup: log in SuperAdmin, SalesHead, Sales Manager, Sales Executive
   │                  (or reuse the saved session if it is still valid)
   │
   │   then, all after session-setup:
   ├─► api + e2e tests (in parallel), each reusing the saved sessions
   │
   └─► auth tests (alongside, one at a time)

Session-setup runs first so its logins never wait behind the auth tests for the one OTP mailbox.
Its time limit grows with the number of roles and `OTP_WAIT_TIMEOUT_SECONDS`.
```

**Login happens once per role per run, not once per test.** The session is saved in
`runtime/session.json`. If it is still valid next time, there is no login at all.

---

## What happens inside one test

A test line like this:

```ts
const res = await api.post('/api/v1/users/departments', { data: { name: 'QA Sales' } });
```

makes the `api` helper do the following:

1. Find the test's **role** (`test.use({ role: ... })`, or SuperAdmin by default).
2. Take that role's saved **session token**.
3. If the endpoint is **sensitive** (listed in the profile, documented with `403 / 2009`), make sure
   the session has a **recent MFA**. If not, run **step-up** first (another OTP email).
4. Add the base URL, the `Origin` header and `Authorization: Bearer <token>`, then send the request.
5. If the answer is `401 / 1020` (session expired): log in again and retry **once**.
6. If the answer is `403 / 2009` (MFA too old): run step-up and retry **once**.
7. Record the request and response, with passwords, tokens and OTPs masked, for the report.

The test itself never deals with tokens, headers or URLs. It only checks the answer:

```ts
await expect(res).toHaveStatus(201);
```

---

## Login, OTP and step-up

```
LOGIN (once per role)                           STEP-UP (only for sensitive endpoints)
POST /identity/login  (username + password)     POST /step-up/mfa/challenge  (with the token)
   │  an OTP email is sent                          │  an OTP email is sent
   ▼                                                ▼
read the OTP from the mailbox (IMAP)            read the OTP from the mailbox
   ▼                                                ▼
POST /identity/mfa/verify  (OTP)                POST /step-up/mfa/verify  (OTP)
   ▼                                                ▼
access token, saved for this role (24 h)        the same token counts as "recent MFA" for 15 min
```

- The login itself counts as recent MFA, so right after a login no step-up is needed.
- These steps live in `auth.flows.ts`. The same code is used to **get sessions** and is **tested**
  by `AUTH-E2E-001` and `AUTH-E2E-002`. If login breaks, you will know at once.

### The shared mailbox

All four roles share **one mailbox**. To make sure a test never takes someone else's code:

- Only **one login or step-up runs at a time** (a lock file in `runtime/`).
- The framework notes which emails already exist **before** sending the request, and accepts only a
  **new** email.
- A test that triggers an OTP email always reads it (`otp.read(...)`), even when it doesn't need the
  code, so the email can't arrive late and confuse the next test.
- If a test stops halfway, the unread email is remembered (`runtime/otp-pending.json`) and set aside
  by the next login.

---

## Roles

| Role | Key in tests | Default? |
|---|---|---|
| SuperAdmin | `super-admin` | yes |
| SalesHead | `sales-head` | |
| Sales Manager | `sales-manager` | |
| Sales Executive | `sales-executive` | |

A test file runs as one role: `test.use({ role: 'sales-head' })`. Without it, it runs as SuperAdmin.
Each role has its own session. The framework does not test "role X may not do Y" (no permission
matrix) unless you ask for it.

---

## Where the sources come from

| Source | Command | Saved in |
|---|---|---|
| API spec (Swagger) | `npm run fetch:swagger` | `data/swagger/current.json` (+ `previous.json` and a `diff-<time>.json` when it changed) |
| Requirements (BRD) | `npm run fetch:brd` | `data/brd/<page>.md` (one file per Confluence page) + `index.json` |

- `fetch:swagger` compares the new spec with the last one. When it changed, it writes a **diff**
  (endpoints added, removed or changed, and each field change). `npm run update` uses that diff to
  change only the affected tests.
- `fetch:brd` downloads every page under the parent pages in `CONFLUENCE_PARENT_PAGE_ID`, including
  children of children. Next time it only downloads pages whose version changed.
- Each BRD page is linked to one or more **modules** (users, approvals, ...). Commands
  `npm run modules:suggest` / `modules:apply` set up this mapping. See
  [6. Configuration](6-configuration.md#modules-and-brd-mapping).

---

## Safety rules built in

- **Secrets stay out of code and logs.** Passwords, tokens and OTPs are masked in every report.
- **Generation never runs in CI.** The fetch and generate commands refuse to run when they detect CI.
- **Tests that change data are tagged `@destructive`** and never run when `ENV=prod`.
- **A wrong password is never sent for a role user** (3 wrong = 30 min lock). Lockout tests use a
  separate throwaway user (`LOCKOUT_USERNAME`).
- **Tests check the API's own error code**, not only the HTTP status, and check that error answers
  don't leak stack traces or the secrets that were sent.
