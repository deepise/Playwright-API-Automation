# 9. Running the tests in CI (GitHub Actions)

CI only **runs** the tests that are committed. Fetching the spec and the BRD and generating tests
stay on your computer (those commands refuse to run in CI).

Three workflow files in `.github/workflows/`:

| File | What |
|---|---|
| `api-tests.yml` | the pipeline: checks the specs, runs the tests, triage, Jira, mail, reports. Runs on push / pull request to `main` and with the **Run workflow** button |
| `api-tests-scheduled.yml` | starts `api-tests.yml` at fixed IST times (written in the file) |
| `jira-raise.yml` | **Raise Jira bugs**: raises, on your decision, the bugs a test run listed for you to verify |

---

## One-time setup

### 1. A GitHub Environment with your settings

GitHub: **Settings → Environments → New environment**, name it `dev` (one per test environment:
`dev`, `stage`, ...). In it, add each `.env` value under **the same name**, as an
**environment secret** (passwords, tokens, user names, e-mail addresses) or an **environment
variable** (everything else). There is no `.env` in CI: the run passes every variable, and every
secret in the list below, to the tests under its own name (`scripts/ci-env.ts`; the run's log lists
the names it passed, never the values). A new **variable** is picked up by itself. A new **secret**
also needs one line in `.github/workflows/api-tests.yml` (`SECRET__<NAME>: ${{ secrets.<NAME> }}`
in the step *Load settings*): GitHub blocks a workflow that hands over all secrets at once as
possibly malicious, so each secret is named there.

Values that are the same for every environment (e.g. the Jira project) can be set once at
repository level instead (**Settings → Secrets and variables → Actions**); an environment's own
value wins over the repository's.

**Secrets** (environment `dev`):

| Secret | Required |
|---|---|
| `SUPER_ADMIN_USERNAME`, `SUPER_ADMIN_PASSWORD` | yes |
| `SALES_HEAD_USERNAME`, `SALES_HEAD_PASSWORD` | yes |
| `SALES_MANAGER_USERNAME`, `SALES_MANAGER_PASSWORD` | yes |
| `SALES_EXECUTIVE_USERNAME`, `SALES_EXECUTIVE_PASSWORD` | yes |
| `SUPER_ADMIN_EMAIL`, `SALES_HEAD_EMAIL`, `SALES_MANAGER_EMAIL`, `SALES_EXECUTIVE_EMAIL` | if set in your `.env` |
| `IMAP_USER`, `IMAP_PASSWORD` | yes (OTP mailbox) |
| `CONFLUENCE_EMAIL`, `CONFLUENCE_API_TOKEN` | yes for Jira (its login) and mail (the recipient) |
| `JIRA_EMAIL`, `JIRA_API_TOKEN` or `JIRA_AUTH_TOKEN` | only if Jira needs another login than Confluence |
| `MAIL_TO`, `MAIL_FROM` | if set in your `.env` |
| `MAIL_GRAPH_CLIENT_SECRET` | with Microsoft Graph mail |
| `SMTP_USER`, `SMTP_PASSWORD` | only with SMTP mail |
| `LOCKOUT_USERNAME`, `LOCKOUT_PASSWORD`, `EXPIRED_SESSION_TOKEN` | optional (those tests skip without them) |
| `OTP_STATIC_VALUE` | only with `OTP_SOURCE=static` |

**Variables** (environment `dev`):

| Variable | Required |
|---|---|
| `ENV` | yes: the same as the environment's name (`dev`). `prod` makes data-changing tests skip |
| `APP_PROFILE`, `BASE_API_URL` | yes |
| `API_ORIGIN` | yes, if your `.env` has it (app-specific value used by the profile) |
| `OTP_SOURCE`, `IMAP_HOST`, `IMAP_PORT`, `IMAP_SECURE`, `IMAP_MAILBOX` | yes (as in your `.env`) |
| `OTP_FROM_FILTER`, `OTP_SUBJECT_FILTER`, `OTP_REGEX`, `OTP_WAIT_TIMEOUT_SECONDS`, `OTP_POLL_INTERVAL_SECONDS` | as in your `.env` |
| `CONFLUENCE_BASE_URL` | yes for Jira (the Jira site defaults to it) |
| `JIRA_PROJECT_KEY` | yes for Jira |
| `JIRA_BASE_URL`, `JIRA_ISSUE_TYPE`, `JIRA_RAISE`, `JIRA_LABELS`, `JIRA_MAX_ISSUES_PER_RUN`, `JIRA_COMMENT_ON_REPEAT` | as in your `.env` |
| `MAIL_TRANSPORT`, `MAIL_GRAPH_TENANT_ID`, `MAIL_GRAPH_CLIENT_ID` | with Microsoft Graph mail |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | only with SMTP mail to another server |
| `AUTH_STORAGE_PATH`, `SESSION_EXPIRY_SKEW_SECONDS`, `FRESH_TOKEN_EXPIRY_SKEW_SECONDS`, `LOG_LEVEL`, `LOG_ENABLED`, `LOG_DIR`, `LOG_RETENTION_DAYS`, `LOG_BODY_MAX` | optional |

Not needed in CI (local only): `SWAGGER_URL`, `SWAGGER_AUTH_HEADER`, `CONFLUENCE_PARENT_PAGE_ID`,
`CONFLUENCE_AUTH_TOKEN`. `JIRA_AUTO_RAISE` and `MAIL_NOTIFY` are workflow variables (next step),
not taken from here per environment.

The run starts with `npm run config:check`: it names any required value that is missing.
Passwords and tokens are masked in the logs and reports.

Tip: under the environment you can add **required reviewers** or limit it to the `main` branch.

### 2. Workflow variables (optional)

**Settings → Secrets and variables → Actions → Variables → New repository variable**. All
optional; the defaults are shown.

| Variable | Default | Meaning |
|---|---|---|
| `SCHEDULE_SUITE` | `full` | which tests the scheduled run executes (suites below) |
| `SCHEDULE_ENVIRONMENT` | `DEFAULT_ENVIRONMENT` | environment for scheduled runs |
| `SCHEDULE_MODULE` | *(all)* | scheduled run for one module only |
| `PUSH_SUITE` | `smoke` | which tests a push / pull request to `main` executes |
| `DEFAULT_ENVIRONMENT` | `dev` | environment for push and scheduled runs |
| `WORKERS` | `2` | parallel workers |
| `JIRA_AUTO_RAISE` | `suggest` | `suggest` (list the possible bugs for you to verify; nothing is raised), `on` (raise them by itself), `dry-run`, `off`. Pull requests are always `dry-run` |
| `MAIL_NOTIFY` | `raised` | `raised`, `failures`, `always`, `off` (pull requests never mail) |
| `APP_PROFILE` | `banking` | the app profile the offline check uses |

The schedule times themselves are in the workflow file (see "On a schedule" below), not a variable.

---

## Suites

| Suite | Runs |
|---|---|
| `full` | every test except `@slow` (default) |
| `full-with-slow` | every test, `@slow` included (long waits, e.g. lockout) |
| `smoke` | `@smoke` tests |
| `regression` | `@regression` tests |
| `security` | `@security` tests |
| `e2e` | the end-to-end flows (`tests/e2e`) |
| `auth` | the auth module (login, OTP, step-up) |
| `slow` | only `@slow` / `@scheduled` tests |

---

## Running it

**By hand** (e.g. right after a deployment): **Actions → API tests → Run workflow**, then choose:

| Field | Example |
|---|---|
| suite | `full` |
| module | `approvals` (empty = all modules) |
| grep | `APPROVALS-API-053`, `USERS-API-0(1|2)`, `@negative` (replaces the suite's tag filter) |
| environment | `dev` |
| workers | `4` (empty = `WORKERS` or 2) |
| jira | `suggest` (default) / `on` / `dry-run` / `off` |
| mail | `raised` / `failures` / `always` / `off` |

**On a schedule:** `.github/workflows/api-tests-scheduled.yml` runs at fixed IST times, written
directly in IST with GitHub's `timezone: Asia/Kolkata` (currently 04:00, 09:00, 16:00, 17:30 and
23:00). To add, change or remove a time, edit its two lines (`- cron: 'minute hour * * *'` plus
`timezone: Asia/Kolkata`) and push to `main`. `SCHEDULE_SUITE` picks the tests. GitHub may start a
scheduled run a few minutes late, runs schedules only from `main`, and pauses them in a repository
with no commits for 60 days (any commit, or re-enabling the workflow, turns them back on).

**On push / pull request to `main`:** when tests, config, framework code or the workflow change,
`PUSH_SUITE` runs. For a pull request, failures may come from the pull request's own test changes,
so it never raises Jira issues (dry-run) and never mails. Pull requests from forks get no secrets:
they only run the offline check.

---

## What a run does

1. **Verify (offline):** `npm run verify`: type-check and check every spec. No secrets. A broken
   spec stops here.
2. **Run tests:** passes the GitHub secrets and variables to the tests, `npm run config:check`, then the suite. Each role
   logs in once (OTP mail) at the start.
3. **Triage, Jira, mail:** the same as locally ([5. Running tests](5-running-tests-and-reports.md)):
   with `suggest` (default) nothing is raised: likely bugs, needs-review failures and conflicts are
   listed for you to verify, "re-run first" failures are held for you, mail problems and other
   environment failures are never listed, and the summary mail goes out per `MAIL_NOTIFY`.
4. **Results:**
   - The run's page shows the triage as its **summary** (why each test failed, verdicts, Jira).
   - **Artifacts** → `api-test-reports-<run>`: the HTML report (`reports/html/index.html`),
     `results.json`, `triage.md`, `jira.json`, `mail.json` and the execution log
     `logs/Execution-<date>_run-<id>.log`. Kept 30 days.
   - The job is red when a test failed.

## Raising Jira bugs after a CI run

The run's summary and mail list the possible bugs and end with what to do, e.g.
`Actions > "Raise Jira bugs" > Run workflow with run id 51030322260 and tests USERS-API-002,AUDIT-API-014`.

1. Verify each one: the summary (or `triage.md` in the artifact), the HTML report, or
   `/triage-failures` in Claude Code.
2. **Actions → Raise Jira bugs → Run workflow**: `run_id` = the test run's id (the number in its
   URL), `tests` = only the test IDs that are real bugs, `environment` = as for the test run.
3. It downloads that run's reports, raises one issue per test (an open issue for the same failure
   is reused, never duplicated) and shows the issue keys in its summary. The issues link the test
   run, not the Raise run. It works while the test run's artifact exists (30 days).

Locally the same is `npm run jira:raise -- --test <ID,ID>` after a local run.

---

Only one run per environment at a time: runs share the OTP mailbox and the test data, so a second
run waits until the first is done. Avoid running the suite on your computer against the same
environment while CI runs (both would read the same OTP mailbox).

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `config:check` shows a group not configured | the names it lists are missing: add them as secrets / variables (step 1), spelled exactly as in `.env` |
| A value seems ignored | check the step *Load settings from GitHub variables and secrets*: it lists every name it passed. A secret wins over a variable of the same name |
| No scheduled runs | the workflow change is not on `main` yet; schedules paused after 60 days without commits (re-enable the workflow in Actions) |
| Every test fails on login / OTP | the OTP mailbox (IMAP) secrets / variables; `npm run otp:check` locally with the same values |
| Jira says not configured | the Jira / Confluence secrets and variables (`JIRA_PROJECT_KEY`, `CONFLUENCE_EMAIL`, ...) |
| The log | in the artifact: `logs/Execution-<date>_run-<id>.log`, search the test ID |
