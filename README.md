# InsightBox API Test Framework

Automated tests for the InsightBox API, written with **Playwright** (TypeScript).

- **Claude Code writes the tests for you** on your computer, from the API spec (Swagger) and the
  requirements (BRD pages in Confluence).
- **You review, run and commit** them.
- **CI only runs** the committed tests (GitHub Actions: on push, by hand, on a schedule).

> **Build status:** all 5 phases are done: setup, fetching the spec and BRD, login with email OTP
> for 4 roles, the auth test suite, test generation with Claude, and CI (GitHub Actions).

---

## Quick start

```bash
npm install
cp .env.example .env                                 # fill it in: see docs/1-getting-started.md
npm run config:check                                 # is .env complete?
npm run otp:check                                    # can we read the OTP emails?
npx tsx scripts/refresh-session.ts --all-roles       # log in every role once
npm run test:auth                                    # run the login/OTP tests (~29 pass, 3 skip)
npm run report:open                                  # look at the report
```

New here? Follow **[docs/1-getting-started.md](docs/1-getting-started.md)** step by step.

---

## What do you want to do?

| I want to... | Do this |
|---|---|
| Set up the project | [1. Getting started](docs/1-getting-started.md) |
| Understand how it all works | [2. How it works](docs/2-how-it-works.md) |
| Bring the tests up to date after a deployment | `npm run sync`, then paste the prompt it prints into Claude Code: [After a deployment](#after-a-deployment) |
| Get tests written for one module | In Claude Code type `/generate-tests <module>`: [4. Generating tests](docs/4-generating-tests-with-claude.md) |
| Write or fix a test by hand | [3. Writing tests](docs/3-writing-tests.md) |
| See how many endpoints and tests there are, per module | `npm run stats` |
| Find out why tests failed or were skipped (bug or not?) | read the triage printed after the run, or type `/triage-failures` in Claude Code: [Triage](docs/5-running-tests-and-reports.md#why-did-a-test-fail-is-it-a-bug-triage) |
| Get the possible Jira bugs of a run listed, verify them, then raise them | `JIRA_AUTO_RAISE=suggest` + `JIRA_PROJECT_KEY` in `.env`; raise with `npm run jira:raise -- --test <ID>` (CI: **Raise Jira bugs** workflow): [Jira](docs/5-running-tests-and-reports.md#raising-jira-issues-automatically) |
| See the list of bugs the framework has raised in Jira | `npm run jira:bugs` (`-- --open` for open ones only): [Bug list](docs/5-running-tests-and-reports.md#the-list-of-raised-bugs) |
| Get a mail with the bugs raised by a run (e.g. scheduled CI while away) | `MAIL_NOTIFY=raised` in `.env`: [Mail](docs/5-running-tests-and-reports.md#run-summary-by-mail) |
| Debug a run (every request, login, OTP and test, with time and worker) | read `logs/Execution-<dd-MM-yyyy>.log`: [Execution log](docs/5-running-tests-and-reports.md#execution-log-for-debugging) |
| Look up a command | [All commands](#all-commands) |
| Run tests and read the report | [5. Running tests and reports](docs/5-running-tests-and-reports.md) |
| Look up an `.env` variable or a profile setting | [6. Configuration](docs/6-configuration.md) |
| Fix an error | [7. Troubleshooting](docs/7-troubleshooting.md) |
| Run the tests in CI (GitHub Actions: by hand, on a schedule, on push) | [9. CI](docs/9-ci.md) |
| Change the framework itself | [8. Internals](docs/8-internals.md) |

---

## How it works in 30 seconds

```
 Swagger spec ─┐                                        ┌─► npm run test:ci  ─► HTML report
               ├─► Claude Code ─► tests/*.spec.ts ─► git┤
 Confluence BRD┘   (on your PC)    (you review)         └─► CI (GitHub Actions)
```

1. **Before tests run**, every role (SuperAdmin, SalesHead, Sales Manager, Sales Executive) logs in
   **once**: username + password → OTP read from the shared mailbox → token. The token is saved and
   reused by all tests (24 hours on dev).
2. **Each test** sends requests with the `api` helper. It adds the URL, the token and the `Origin`
   header, and does the extra OTP check (step-up) for sensitive endpoints by itself.
3. **Each test checks** the status and the API's own error code (`appCode`), and that error answers
   leak nothing.

A test looks like this:

```ts
test('USERS-API-002 a missing name is a validation error (400 / 0001)',
  { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.5') },
  async ({ api }) => {
    const res = await api.post('/api/v1/users/departments', {
      data: { departmentCode: 'QA_X1' },                 // "name" is missing on purpose
      headers: { 'Idempotency-Key': random.uuid() },
    });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
```

---

## After a deployment

One command, one paste:

```
npm run sync
```

1. It downloads the live Swagger spec and the BRD, and compares the spec with the previous one.
2. It works out what the tests need and writes the plan to `.gen/sync/PLAN.md`.
3. It prints a prompt (and copies it to the clipboard on Windows). Paste it into Claude Code in
   VS Code. The prompt starts with the skill that fits:

| What `sync` found | Prompt starts with | Claude does |
|---|---|---|
| Endpoints without tests: whole modules (the first time: all of them), or gaps in partly tested modules | `/setup-tests` | writes their tests, one module at a time: positive, negative, E2E flows |
| New endpoints only | `/generate-tests` | writes tests for the new endpoints, in the right module |
| Changed or removed endpoints only | `/update-tests` | updates or retires only the tests that use them |
| Both new and changed endpoints | `/sync-tests` | both of the above |
| Nothing | (no prompt) | "Nothing to do" |

New endpoints that belong to no module yet are placed first: Claude adds them to the right module (or
a new one) in the app profile, then writes their tests. You approve the `modules:apply` step.
When Claude is done: review the tests, run them against dev if you like, commit.
Details: [4. Generating tests](docs/4-generating-tests-with-claude.md#after-a-deployment-npm-run-sync).

---

## What to type into Claude Code

| You type | Claude does |
|---|---|
| (the prompt `npm run sync` printed) | applies the plan: see [After a deployment](#after-a-deployment) |
| `/setup-tests` | first tests for every module that has none |
| `/generate-tests` | shows all modules with their test coverage, asks which one |
| `/generate-tests users` | fetches fresh sources, plans the cases, writes the tests, checks them, reports gaps and conflicts |
| `/generate-tests users --uncovered` | the same, only for endpoints without tests |
| "generate tests for users, show me the plan first" | stops after the plan for your review |
| `/update-tests` | after an API change: updates only the tests of the endpoints that changed |
| `/triage-failures` | after a run: decides per failed test whether it is an API bug, an out-of-date test, a BRD vs spec conflict or the environment; writes bug reports |
| "run the users tests" | runs them against your environment (only when you ask) |

Details: [4. Generating tests](docs/4-generating-tests-with-claude.md).

---

## All commands

"Calls" says what a command talks to. Commands marked *local only* refuse to run in CI.

**Setup and checks**

| Command | What it does | Calls |
|---|---|---|
| `npm run config:check` | checks `.env` and the app profile; lists the modules | nothing |
| `npm run otp:check` | checks the OTP mailbox step by step | mailbox |
| `npm run session:refresh` | log in again now (`-- --all-roles`, `--role <key>`, `--status`, `--fresh`) | API, mailbox |

**After a deployment: sources and generation** (local only)

| Command | What it does | Calls |
|---|---|---|
| `npm run sync` | **the main one**: fetch spec + BRD, compare, write `.gen/sync/PLAN.md`, print the prompt for Claude | spec URL, Confluence |
| `npm run sync -- --offline` | the same plan again without fetching (e.g. after `modules:apply`) | nothing |
| `npm run fetch:swagger` | download the API spec only; writes a diff if it changed | spec URL |
| `npm run fetch:brd` | download the BRD pages only (changed pages only) | Confluence |
| `npm run modules:suggest` | preview how endpoints and BRD pages map to modules; changes nothing | nothing |
| `npm run modules:apply` | write that mapping into the app profile, then re-fetch the BRD | Confluence |
| `npm run modules:check` | re-fetch the BRD and report what is still unmapped | Confluence |
| `npm run generate` | modules with endpoints, coverage, last generation date | nothing |
| `npm run generate -- <module>` | write a generation brief (`--endpoint "METHOD /path"`, `--uncovered`, `--done`) | nothing |
| `npm run update` | modules with spec changes not yet applied | nothing |
| `npm run update -- <module>` | write an update brief (`--diff <file>`, `--done`) | nothing |

**Numbers and checks before a commit**

| Command | What it does | Calls |
|---|---|---|
| `npm run stats` | endpoints and tests per module: covered, positive, negative, E2E, totals (`-- --markdown`: also `reports/test-stats.md`) | nothing |
| `npm run verify` | `typecheck` + `validate:tests`. **Run before every commit.** | nothing |
| `npm run typecheck` | TypeScript check only | nothing |
| `npm run validate:tests` | checks every spec: IDs unique, folders, roles, endpoints exist; counts tests by tag | nothing |

**Running tests**

| Command | What it does | Calls |
|---|---|---|
| `npm run test:auth` | the auth tests (login, OTP, step-up), without `@slow` | API, mailbox |
| `npm run test:ci` | all tests except `@slow` | API, mailbox |
| `npm run test:scheduled` | `@scheduled` and `@slow` tests (long waits) | API, mailbox |
| `npx playwright test tests/api/<module> tests/e2e/<module>` | one module's tests | API |
| `npx playwright test --grep "<ID or @tag>"` | one test, or one tag | API |
| `npx playwright test <folder> --list` | list the tests without running them | nothing |
| `npm run triage` | why the last run's tests failed (likely bug / needs review / not a bug) and were skipped, with what to do; writes `reports/triage.md` (also printed after every run) | nothing |
| `npm run jira:raise` | raise Jira issues for the last run's likely bugs, needs-review failures and BRD conflicts except timeouts and other "re-run first" failures, which are held for you (`-- --test <ID>`: raise one yourself; `-- --dry-run`: only show them; `-- --check`: test the Jira settings). With `JIRA_AUTO_RAISE=suggest` every run lists them for you to verify; with `on` it raises them by itself | Jira |
| `npm run jira:bugs` | list every Jira issue the framework raised, per module, with status, test ID, verdict and link (`-- --open`, `--module <m>`, `--since 7`, `--markdown` writes `reports/jira-bugs.md`). Read-only | Jira |
| `npm run notify` | mail the last run's summary (Jira issues raised per module). `-- --test`: test mail; `-- --preview`: show it. With `MAIL_NOTIFY` set, every run mails by itself | mail server |
| `npm run report:open` | open the last HTML report | nothing |

**In Claude Code (skills)**: `/setup-tests`, `/generate-tests`, `/update-tests`, `/sync-tests`, `/triage-failures`.
See [What to type into Claude Code](#what-to-type-into-claude-code).

On **Windows PowerShell 5.1**, flags after `--` work for `sync`, `generate`, `update`, `stats`, `triage`, `jira:raise`, `jira:bugs`, `notify` and `session:refresh`. For
other commands write `npm run x -- -- --flag` (PowerShell drops one `--`), or run the script directly:
`npx tsx scripts/<name>.ts --flag`.

---

## Folder map

```
.env                      your secrets (never committed)            ← you fill this in
config/apps/banking/      what InsightBox is: modules, roles, login steps, domain notes
tests/api/<module>/       API tests (one endpoint per file)          ← generated + reviewed
tests/e2e/<module>/       end-to-end flow tests                      ← generated + reviewed
data/swagger/, data/brd/  downloaded spec and BRD (don't edit by hand)
prompts/, templates/      how Claude writes tests
docs/                     this guide
reports/                  test reports (not committed)
logs/                     execution logs, one file per day / per CI run (not committed)
runtime/                  saved sessions, OTP bookkeeping (not committed)
src/, scripts/            framework code (generic, rarely changed)
```

---

## Rules everyone follows

1. **No secrets in code.** Passwords, tokens and OTPs live only in `.env`; reports mask them.
2. **Tests follow the BRD.** No BRD rule → only contract checks, reported as a gap. BRD and API
   disagree → the test is marked `test.fixme('conflict: ...')` and the team decides.
3. **Never weaken a check to make a test pass.** A red test is information.
4. **Never send a wrong password for a role user** (3 wrong = 30 min lock).
5. **Tests that change data are `@destructive`** and never run against `prod`.
6. **Generating tests is local only.** CI only runs them.
7. **`npm run verify` before every commit.**
