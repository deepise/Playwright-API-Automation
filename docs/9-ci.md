# 9. Running the tests in CI (GitHub Actions)

CI only **runs** the tests that are committed. Fetching the spec and the BRD and generating tests
stay on your computer (those commands refuse to run in CI).

Two workflow files in `.github/workflows/`:

| File | What |
|---|---|
| `api-tests.yml` | the pipeline: checks the specs, runs the tests, triage, Jira, mail, reports. Runs on push / pull request to `main` and with the **Run workflow** button |
| `api-tests-scheduled.yml` | starts `api-tests.yml` at the hours you choose (a setting, no code change) |

---

## One-time setup

### 1. A GitHub Environment with your `.env`

GitHub: **Settings → Environments → New environment**, name it `dev` (one per test environment:
`dev`, `stage`, ...). In it, **Add environment secret**:

| Secret | Value |
|---|---|
| `ENV_FILE` | the whole content of your `.env` for that environment (copy-paste it) |

The run writes it to `.env` at the start and deletes it at the end. Everything else (Jira, mail,
logs, OTP mailbox) works as on your computer. Passwords and tokens are masked in the logs and
reports.

Tip: under the environment you can add **required reviewers** or limit it to the `main` branch.

### 2. Variables (optional)

**Settings → Secrets and variables → Actions → Variables → New repository variable**. All
optional; the defaults are shown.

| Variable | Default | Meaning |
|---|---|---|
| `SCHEDULE_TIMES_IST` | *(empty: no scheduled runs)* | hours to run, IST, on the hour, two digits, comma-separated: `02:00` or `02:00,14:00` |
| `SCHEDULE_SUITE` | `full` | which tests the scheduled run executes (suites below) |
| `SCHEDULE_ENVIRONMENT` | `DEFAULT_ENVIRONMENT` | environment for scheduled runs |
| `SCHEDULE_MODULE` | *(all)* | scheduled run for one module only |
| `PUSH_SUITE` | `smoke` | which tests a push / pull request to `main` executes |
| `DEFAULT_ENVIRONMENT` | `dev` | environment for push and scheduled runs |
| `WORKERS` | `2` | parallel workers |
| `JIRA_AUTO_RAISE` | `on` | `on`, `dry-run`, `off` (pull requests are always `dry-run`) |
| `MAIL_NOTIFY` | `raised` | `raised`, `failures`, `always`, `off` (pull requests never mail) |
| `APP_PROFILE` | `banking` | the app profile the offline check uses |

Change the schedule time any day by editing `SCHEDULE_TIMES_IST`; the next run uses it.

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
| jira | `on` / `dry-run` / `off` |
| mail | `raised` / `failures` / `always` / `off` |

**On a schedule:** set `SCHEDULE_TIMES_IST` (and `SCHEDULE_SUITE`). Each hour GitHub checks the
setting; the hours not listed show as *skipped* in Actions and cost nothing. GitHub may start a
scheduled run a few minutes late, and it pauses schedules in a repository with no commits for 60
days (any commit, or re-enabling the workflow, turns them back on).

**On push / pull request to `main`:** when tests, config, framework code or the workflow change,
`PUSH_SUITE` runs. For a pull request, failures may come from the pull request's own test changes,
so it never raises Jira issues (dry-run) and never mails. Pull requests from forks get no secrets:
they only run the offline check.

---

## What a run does

1. **Verify (offline):** `npm run verify`: type-check and check every spec. No secrets. A broken
   spec stops here.
2. **Run tests:** writes `.env` from `ENV_FILE`, `npm run config:check`, then the suite. Each role
   logs in once (OTP mail) at the start.
3. **Triage, Jira, mail:** the same as locally ([5. Running tests](5-running-tests-and-reports.md)):
   likely bugs and conflicts are raised, "re-run first" failures are held for you, mail problems
   and other environment failures are never raised, and the summary mail goes out per `MAIL_NOTIFY`.
4. **Results:**
   - The run's page shows the triage as its **summary** (why each test failed, verdicts, Jira).
   - **Artifacts** → `api-test-reports-<run>`: the HTML report (`reports/html/index.html`),
     `results.json`, `triage.md`, `jira.json`, `mail.json` and the execution log
     `logs/Execution-<date>_run-<id>.log`. Kept 30 days.
   - The job is red when a test failed.

Only one run per environment at a time: runs share the OTP mailbox and the test data, so a second
run waits until the first is done. Avoid running the suite on your computer against the same
environment while CI runs (both would read the same OTP mailbox).

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `Secret ENV_FILE is missing in the GitHub Environment 'dev'` | Step 1: create the environment and its `ENV_FILE` secret (exact names) |
| `config:check` shows a group not configured | that variable is missing in `ENV_FILE` |
| No scheduled runs | `SCHEDULE_TIMES_IST` empty or not two-digit hours (`02:00`, not `2:00`); schedules paused after 60 days without commits |
| Every test fails on login / OTP | the OTP mailbox (IMAP) settings in `ENV_FILE`; `npm run otp:check` locally with the same values |
| Jira says not configured | the Jira / Confluence values in `ENV_FILE` (`JIRA_PROJECT_KEY`, ...) |
| The log | in the artifact: `logs/Execution-<date>_run-<id>.log`, search the test ID |
