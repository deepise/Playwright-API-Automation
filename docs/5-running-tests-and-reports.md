# 5. Running tests and reading reports

---

## The main commands

| Command | Runs |
|---|---|
| `npm run test:auth` | the auth tests only (login, OTP, step-up). About 32 tests. |
| `npm run test:ci` | everything except `@slow` tests |
| `npm run test:scheduled` | the `@scheduled` and `@slow` tests (e.g. AUTH-API-027, which waits ~11 minutes) |
| `npx playwright test tests/api/users` | one module's API tests |
| `npx playwright test tests/api/users tests/e2e/users` | one module, API and E2E |
| `npx playwright test --grep USERS-API-001` | one test, by ID |
| `npx playwright test --grep @smoke` | by tag (`@smoke`, `@security`, `@negative`, `@users`, ...) |
| `npx playwright test --list` | list the tests without running them |

Tests always run against the API in `BASE_API_URL` (your `.env`).

---

## The report

```bash
npm run report:open
```

- **HTML report:** `reports/html/`. Click a test to see its steps, its **role** and its **BRD
  references** (annotations).
- **`steps.json`** (attached to each test): every request and response of the test, in order, with
  passwords, tokens and OTPs masked. This is the first place to look when a test fails.
- **`login-steps.json`** (attached to the `session-setup` test): which roles logged in and which
  reused a saved session.
- **JSON results:** `reports/results.json` (for tools and CI).

When a check fails, the error message already shows the request and the answer, for example:

```
expected status 201, got 409
POST https://<your-api>/api/v1/users/departments
response 409: {"appCode":"3014","httpStatus":409,"message":"Department code already exists", ...}
```

---

## Why did a test fail? Is it a bug? (triage)

After every run, a short **triage** is printed under the results (only when something failed or
was skipped), and saved to `reports/triage.md`. For each failed test it gives:

- a **verdict**:
  - **LIKELY BUG**: the API broke a rule the test documents. Examples: a 5xx error, an error
    response that leaks internals, the API accepting a request the BRD says it must reject, or a
    value that differs from the BRD.
  - **NEEDS REVIEW**: someone has to compare with the spec and BRD. Examples: a different error
    code, a 400 for a request the test thought was valid (maybe the spec changed), or a 403 or 404.
  - **NOT A BUG**: the environment, test data or test code. Examples: rate limit (429), API
    unreachable, OTP mail late, expired session, leftover data (409).
- **Why**: what happened, including the API's own message.
- **Do**: what to do next, and **Run**: the commands for it.
- the test's **BRD** reference.

`reports/triage.md` also has, for each likely bug, a **bug report text** to paste into a ticket:
request, status, app code, message and traceId.

Skipped tests are grouped by reason, each with what to do (see the next section).

```
[NOT A BUG] SALES-TARGETS-API-055 a target on hold returns to the stage it was held at
  tests/api/sales-targets/targets.spec.ts:656  (rate limit)
  Why:  The API refused the request because too many were sent in a short time (429 / 4108). ...
  Do:   Not an API bug. Re-run this module alone with fewer workers. ...
  Run:  npx playwright test tests/api/sales-targets tests/e2e/sales-targets --workers=2
        npx playwright test --grep "SALES-TARGETS-API-055\b"
```

Every failure and skip reason comes with **Run:** lines: the exact commands to copy, in order (they
work in PowerShell and Git Bash). For example: re-run just that test, re-run its module, log in
again, check the mailbox, check for spec changes (`npm run sync`), or `/triage-failures <ID>` in
Claude Code.

The verdicts are rules of thumb, worked out from the error and the test's BRD reference. For a
**second opinion**, type `/triage-failures` in Claude Code. Claude reads each failed test, the
spec and the BRD, and decides for each failure: API bug, out-of-date test, BRD vs spec conflict,
or environment. It writes the bug reports and fixes tests that are out of date (it never loosens
a check just to make a test pass).

`npm run triage` shows the triage of the last run again (from `reports/results.json`).

---

## Why are some tests skipped?

A skipped test always says why in the report and in the triage. Common reasons:

| Reason in the report | What to do |
|---|---|
| `requires env: LOCKOUT_USERNAME, LOCKOUT_PASSWORD` | Optional. Ask for a throwaway test user (it gets locked by the lockout test). Never use a role user. |
| `requires env: EXPIRED_SESSION_TOKEN` | Optional. Save an `accessToken` in `.env`; a day later it has expired. |
| `<Role>: missing SALES_HEAD_USERNAME, ...` | That role has no user in `.env`. Fill it in or ignore. |
| `destructive tests never run against prod` | `ENV=prod`: tests that change data are skipped on purpose. |
| a `test.skip(true, '...')` reason written in the test | The test waits for something (data, a decision). Read the reason. |

`test.fixme` tests (shown as skipped too) mark a **known problem**, usually a conflict between the BRD
and the API. They are listed in Claude's generation report.

---

## Sessions

Logins are saved in `runtime/session.json` and reused while valid (24 hours on dev). You rarely need
to touch them, but you can:

| Command | What |
|---|---|
| `npx tsx scripts/refresh-session.ts --status` | show each role's saved session and when it expires (no network) |
| `npm run session:refresh` | log in the default role again now |
| `npx tsx scripts/refresh-session.ts --role sales-head` | log in one role again |
| `npx tsx scripts/refresh-session.ts --all-roles` | log in every configured role again |
| `npx tsx scripts/refresh-session.ts --fresh` | force a new step-up (recent MFA) |

To start completely fresh, delete `runtime/session.json`. The next run logs in again.

---

## Before you commit

```bash
npm run verify
```

Offline: type-checks the code and checks every test file. It must say **All specs valid**.

---

## Good habits

- Run a module's tests after generating or changing them, before you commit.
- A red test is information. Find out whether the API, the test or the BRD is wrong
  ([4. Generating tests](4-generating-tests-with-claude.md#what-you-should-check-after-generation)).
- Don't run the whole suite in a loop against dev: each run sends OTP emails and creates `QA` data.
- Set `DEBUG_AUTH=1` to see the session and lock decisions in the console when login behaves
  strangely (tokens are never printed).
