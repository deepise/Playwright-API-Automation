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
| `npx playwright test --grep USERS-API-001` | one test, by ID (not for a step of a group that runs in order: run the group, see the triage section) |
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
  - **LIKELY BUG**: the API broke a rule the test documents. Examples: a 5xx error (502, 503 and 504 included), an error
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

Some tests are steps of a group that runs in order (`test.describe.configure({ mode: 'serial' })`):
an earlier step creates the data the later ones use. Such a test cannot be re-run alone (with
`--grep <ID>` its set-up steps do not run, and it fails for that reason). For those, **Run:**
re-runs the whole group, and **Do:** says so:

```
npx playwright test tests/api/sales-targets/reassignment-and-payment.spec.ts --grep "Reassigning within a downline"
```

The verdicts are rules of thumb, worked out from the error and the test's BRD reference. For a
**second opinion**, type `/triage-failures` in Claude Code. Claude reads each failed test, the
spec and the BRD, and decides for each failure: API bug, out-of-date test, BRD vs spec conflict,
or environment. It writes the bug reports and fixes tests that are out of date (it never loosens
a check just to make a test pass).

`npm run triage` shows the triage of the last run again (from `reports/results.json`).

---

## Raising Jira issues automatically

The framework can turn the triage into Jira issues, after any run: one test, a module, the whole
suite, on your PC or in CI. **By default it raises nothing by itself** (`JIRA_AUTO_RAISE=suggest`):
it lists the possible bugs, you verify them, and you raise the real ones (see *Suggest* below).
The table says which failures are listed (`suggest`) or raised (`on`).

| Triage result | Listed / raised? |
|---|---|
| **LIKELY BUG** (including any 5xx server error, also on a request that should send a mail) | yes |
| **NEEDS REVIEW** | yes (the issue says the verdict still needs checking) |
| Timeout (the test ran out of time, or one request got no answer in time), slow answer, record not found: the advice is **re-run first** | **no, held for you**: you decide after a re-run (below) |
| BRD vs spec conflict (`test.fixme('conflict: ...')`, "Ask the BRD owner / API team") | yes |
| **NOT A BUG** (rate limit, environment, anything about mails: OTP mail not received, mailbox / IMAP problem, request that should send the mail refused; missing settings, session, test data, test code) | no |
| flaky (passed on retry), other skips | no |

**Held for you.** A timeout or a missing record often goes away on a re-run, so one failure is no
proof of an API bug. These are not raised; the triage shows them with
`Jira: not raised automatically: re-run first`, the run ends with the list, and the mail lists them
under *Held for you*. Re-run them; if they still fail and you think it is a bug, raise them yourself:

```bash
npm run jira:raise -- --test AUDIT-API-014              # one test
npm run jira:raise -- --test AUDIT-API-014,USERS-API-020  # several
```

**Suggest (the default you should use).** With `JIRA_AUTO_RAISE=suggest` the run checks Jira
for issues that are already open, creates nothing, and ends with the list to verify and the
command that raises them (the mail and the CI summary show the same):

```
=== Jira (suggest): 2 possible bug(s) for you to verify, nothing raised; already open 1 ===
  verify                [API test] USERS-API-002 Likely bug: rule not enforced - POST /api/v1/users/departments -> 201
  verify                [API test] AUDIT-API-014 Needs review: business outcome - GET /api/v1/audit/events -> 200
  open        QA-198     [API test] USERS-API-020 BRD vs spec conflict: BRD 3.5.3.5 says max 40 chars; spec says 50
  Verify them (reports/triage.md has the details), then raise the real bugs, e.g. all of them:
    npm run jira:raise -- --test USERS-API-002,AUDIT-API-014
```

Verify each one in `reports/triage.md` (or with `/triage-failures` in Claude Code), then run the
command with only the test IDs that are real bugs. For a CI run the command is the **Raise Jira
bugs** workflow instead (Actions > Raise Jira bugs > Run workflow, with the run id and the test
IDs): it reads that run's triage, so you need nothing on your PC. See
[CI](9-ci.md#raising-jira-bugs-after-a-ci-run).

**Settings** in `.env` (or as CI variables):

```
JIRA_AUTO_RAISE=suggest     # off (default) | suggest | dry-run | on (raises by itself, no review)
JIRA_PROJECT_KEY=QA         # your project's key
```

The Jira site and login default to your Confluence ones (`CONFLUENCE_BASE_URL`,
`CONFLUENCE_EMAIL`, `CONFLUENCE_API_TOKEN`). Set `JIRA_BASE_URL` / `JIRA_EMAIL` / `JIRA_API_TOKEN`
only if Jira is elsewhere or needs another account. `npm run config:check` shows whether Jira is
ready, `npm run jira:raise -- --check` tests the login. Try `JIRA_AUTO_RAISE=dry-run` first: it prints what it would raise and creates nothing.

When issues are raised (`jira:raise`, the Raise Jira bugs workflow, or `JIRA_AUTO_RAISE=on`):

```
=== Jira (on): raised 2, already open 1 ===
  raised      QA-231     [API test] USERS-API-002 Likely bug: rule not enforced - POST /api/v1/users/departments -> 201
                         https://your-site.atlassian.net/browse/QA-231
  open        QA-198     [API test] USERS-API-020 BRD vs spec conflict: BRD 3.5.3.5 says max 40 chars; spec says 50
```

What each issue holds: verdict and reason, what to do, the BRD section, the request (path, no
host), status, app code, message and traceId, the test (ID, file, endpoint, re-run command), the
environment and the run (CI job link in CI), and the error. Passwords, tokens, OTPs, usernames and
e-mail addresses from `.env` are replaced by `***` first.

**No duplicates.** Each problem has a label, `apitest-<id>`, made from the test ID and the kind
of failure. If an **open** issue with that label exists, no new one is raised: the run shows
`open QA-198` (with `JIRA_COMMENT_ON_REPEAT=true` it also comments "seen again"). After the issue
is closed, a new failure raises a new issue.

**Limits.** At most `JIRA_MAX_ISSUES_PER_RUN` (default 10) new issues per run (`suggest` lists them all), so a broken
environment can't flood the board. A run you stop (Ctrl+C) raises nothing. If Jira is down or a
setting is wrong, the run says so and carries on: Jira never fails a test run.

**Commands:**

| Command | What |
|---|---|
| `npm run jira:raise -- --check` | checks the settings: who you are logged in as (the reporter), the project, the issue type. Creates nothing |
| `npm run jira:raise -- --dry-run` | what the last run would raise (from `reports/triage.json`) |
| `npm run jira:raise` | raise them now (e.g. with `JIRA_AUTO_RAISE=off`, after looking at the triage) |
| `npm run jira:raise -- --max 30` | the same, with a higher cap for this time |
| `npm run jira:raise -- --test <ID,ID>` | raise only these tests from the last triage, held ones included (your decision) |
| `npm run jira:raise -- --include-held` | raise everything, held ones included |

### The list of raised bugs

```bash
npm run jira:bugs
```

Asks Jira for every issue the framework raised (they all carry the `JIRA_LABELS` label,
`api-test-auto` by default) and prints them per module: issue key, status, test ID, verdict,
created date, assignee, summary and link. Open issues come first; `*` marks the ones the last run
raised or updated. It only reads, so it is safe to run any time, locally or in CI.

| Command | What |
|---|---|
| `npm run jira:bugs -- --open` | only unresolved issues |
| `npm run jira:bugs -- --module approvals` | one module |
| `npm run jira:bugs -- --since 7` | created in the last 7 days (or `--since 2026-12-01`) |
| `npm run jira:bugs -- --markdown` | also writes `reports/jira-bugs.md`: a summary per module and a table with links, to share |
| `npm run jira:bugs -- --json` | also writes `reports/jira-bugs.json` |

Issues raised by hand (not by the framework) are not listed unless they carry the same label.
| `/triage-failures` in Claude Code | Claude checks each failure against the spec and BRD, then raises or comments in Jira through the **Atlassian MCP**, with the same labels (so nothing is raised twice). Needs the Atlassian MCP connected (`/mcp` in Claude Code). |

Why two ways? The automatic raising runs inside the test run (also in CI), where there is no
Claude, so it talks to Jira directly. The MCP is Claude's own connection to Jira: it is used when
you ask Claude to look at the failures.

---

## Run summary by mail

After a run, you can get a mail saying which Jira issues were raised, **per module**. This is
handy when a scheduled CI run happens while you're away.

```
Subject: [API tests] dev: 2 Jira issue(s) raised, 1 still open (users 3) - 118 passed, 4 failed

Tests: 118 passed, 4 failed, 0 flaky, 1 skipped.
Jira: 2 raised, 1 already open.

users (3)
  QA-231  NEW   Likely bug            USERS-API-002  label apitest-086315c14c
      [API test] USERS-API-002 Likely bug: rule not enforced - POST /api/v1/users/departments -> 201
      https://your-site.atlassian.net/browse/QA-231
  QA-198  OPEN  BRD vs spec conflict  USERS-API-020  label apitest-9c2d05a7a8
  ...
Failed but not raised (not an API bug): USERS-API-009 (rate limit)
```

The HTML version shows the same as a table, with links to the issues and to the CI run.

**Turn it on** in `.env` (or as CI secrets): `MAIL_NOTIFY=raised` (`on` means the same). The values are:
- `raised`: mail only when issues were raised or are still open;
- `failures`: mail whenever a test failed;
- `always`: mail after every run;
- `off`: no mail (the default).

By default:
- it goes to the **Confluence e-mail** (`CONFLUENCE_EMAIL`), or to `MAIL_TO` if you set it
  (comma-separated);
- it is sent **from the Confluence e-mail** too (`CONFLUENCE_EMAIL`, or `MAIL_FROM`), a
  Microsoft 365 account, in one of two ways:

| Way | What you set | Notes |
|---|---|---|
| SMTP (`smtp.office365.com:587`, the default) | `SMTP_PASSWORD`: that account's password | Many Microsoft 365 tenants turn the SMTP password login off. Then the mail fails with *SMTP AUTH / basic authentication is disabled*: ask IT to enable SMTP AUTH for that mailbox, or use Graph. |
| Microsoft Graph | `MAIL_GRAPH_TENANT_ID`, `MAIL_GRAPH_CLIENT_ID`, `MAIL_GRAPH_CLIENT_SECRET` | Microsoft's supported way for automated mail. IT creates an app registration (Entra ID) with the **application** permission `Mail.Send` and admin consent, and gives you the three values. Used automatically when they are set. |

  To send from the OTP mailbox as before, set `MAIL_FROM` to `IMAP_USER`'s address: its
  provider's SMTP and `IMAP_PASSWORD` are then used.

`npm run config:check` shows whether mail is ready.

| Command | What |
|---|---|
| `npm run notify -- --test` | send a short test mail, to check the settings |
| `npm run notify -- --preview` | print the summary of the last run without sending it |
| `npm run notify` | mail the summary of the last run now |

In CI, the mail and Jira settings must be CI secrets, like the other `.env` values. A mail problem
is reported and never fails the run.

---

## Execution log (for debugging)

Every run writes a detailed log to the `logs/` folder at the project root:

| Where | File |
|---|---|
| Your computer | `logs/Execution-<dd-MM-yyyy>.log`. One file per day: every run of that day is added to it, and the next day starts a new file. |
| CI | A new file for every run: `logs/Execution-<dd-MM-yyyy>_run-<CI run id>.log`. Keep `logs/` as a build artifact to read it later. |

Each line looks like this:

```
21-12-2026 14:05 [worker-2] INFO  ApiClient : POST https://.../api/v1/approvals -> 201 (184 ms) [role sales-head, auth session] (api-client.ts:174)
```

`date [thread] LEVEL class : message (file:line)`. The thread is the Playwright worker
(`worker-0`, `worker-1`, ...) or `main` (the runner itself, Jira and mail).

What gets logged:

| Class | What |
|---|---|
| `Run` | run start (tests, projects, workers, env) and end (passed / failed / skipped, duration), runner errors |
| `Test` | `START` and `END` of every test with its file:line, role and duration; a failure with its error |
| `ApiClient` | every request: method, URL, status, time, role; at DEBUG also the headers and bodies; retries after an expired session |
| `SessionManager` | login and step-up as a role, reused sessions, lock decisions |
| `OtpReader`, `OtpProvider` | waiting for an OTP mail, received (never the code), timeouts, late mails set aside |
| `JiraRaise`, `NotifyMail` | each issue raised or updated, each mail sent or why not |

Passwords, tokens, OTPs and other secrets from `.env` are replaced by `***`, so you can attach a
log to a bug. To find one test, search the file for its ID (e.g. `APPROVALS-API-053`) and read
the lines between its `START` and `END` in the same worker.

Settings (all optional, in `.env`): `LOG_LEVEL` (`DEBUG` default, `INFO` to skip the bodies,
`WARN`, `ERROR`), `LOG_ENABLED=false` to turn it off, `LOG_DIR`, `LOG_RETENTION_DAYS` (local files
older than this are deleted; default 30, `0` keeps them), `LOG_BODY_MAX` (characters of a body;
default 4000). `logs/` is not committed.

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
- When something behaves strangely, read the [execution log](#execution-log-for-debugging) first.
  Set `DEBUG_AUTH=1` to also see the session and lock decisions in the console (tokens are never
  printed).
