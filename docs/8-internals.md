# 8. Internals (for maintainers)

Details for people who change the framework itself. You don't need this page to write or run tests.

---

## Project structure

```
.env.example                    all variables, documented (copy to .env, gitignored)
config/
  env.ts                        generic env loader, validated per group
  apps/banking/                 the ONLY app-specific folder (describes InsightBox)
    app.profile.ts              modules, swagger/BRD mapping, roles, auth settings, sensitive endpoints
    auth.flows.ts               login and step-up flows (used for sessions AND tested by the auth specs)
    domain-notes.md             API conventions + facts confirmed by the API team
    test-data.rules.json        test-data conventions
src/
  core/
    config/                     app-profile schema + loader, module mapping
    swagger/                    OpenAPI normaliser, schema flattening, spec diff, documented responses
    brd/                        Confluence client, storage-format → Markdown, API path finder
    http/                       ApiClient (auth per role, Origin, retries, masked request log), secret masking
    auth/                       session manager (cache, expiry, locks), flow contract, OTP providers + otp.read()
    generation/                 module context, brief renderer, spec scanner, generation state
    net/                        HTTP helper for the fetch scripts
    util/                       random test values
  runner/
    fixtures.ts                 Playwright fixtures: role, user, api, otp, auth
    matchers.ts                 toHaveStatus / toHaveAppCode / toNotLeak / toRespondWithin
    projects.ts                 project names shared with playwright.config.ts
scripts/                        config-check, otp-check, fetch-swagger, fetch-brd, map-modules,
                                refresh-session, validate-tests, generate, update
prompts/                        generate.md, update.md: the procedures Claude follows
templates/                      api.spec.ts.tmpl, e2e.spec.ts.tmpl
.claude/skills/                 /generate-tests, /update-tests
data/swagger/                   current.json, previous.json, diff-<ts>.json, state.json (committed)
data/brd/                       <page-slug>.md + index.json (committed)
tests/
  fixtures.ts                   what every spec imports
  _setup/session.setup.ts       logs every configured role in once per run
  api/<module>/*.spec.ts, e2e/<module>/*.spec.ts
  generation-state.json         per module: last generation/update, spec sha, last diff applied
.gen/<module>/                  generation / update briefs (gitignored)
runtime/                        session.json, OTP bookkeeping, locks (gitignored, never read by Claude)
reports/                        html/, results.json, test-results/ (gitignored)
```

**Rule:** nothing under `src/`, `scripts/`, `prompts/` or `templates/` may name the domain. App
content lives in `config/apps/<profile>/`.

---

## `fetch:swagger`

1. Downloads `SWAGGER_URL` (JSON or YAML; Swagger 2.0, OpenAPI 3.0 and 3.1).
2. Sorts keys so re-ordering is never a change, and hashes the result.
3. Unchanged hash: nothing is rewritten (only `state.json › lastCheckedAt`).
4. Changed: writes `diff-<timestamp>.json`, rotates `history/ ← previous.json ← current.json ← new`,
   records `latestDiff`. The first run saves a baseline only.

The diff lists added, removed and changed endpoints. Each change is one entry: path-parameter renames,
parameters, request/response fields (added, removed, type, format, required, nullable, enum,
constraints), status codes, content types and security, each flagged `breaking` or not, plus
`affectedModules`. `$ref`, `allOf`, `oneOf`/`anyOf` and recursive schemas are resolved. A renamed path
parameter is a **change**, not remove + add.

## `fetch:brd`

1. Walks every root in `CONFLUENCE_PARENT_PAGE_ID` and all descendants, depth-first, in Confluence
   order. A page under two roots is fetched once.
2. Skips pages matching `brdTree.excludeTitlePatterns` (and their subtree); stops at `maxDepth`.
3. Incremental: a page body is fetched only when its version changed (`--force` re-pulls all).
4. Converts storage format to Markdown (tables, lists, code, panels, statuses, task lists, links).
5. Writes `data/brd/<slug>.md` (front-matter + body) and `index.json` (page → title, file, version,
   parent, ancestors, modules; `byModule`).
6. Deletes files of pages no longer in the tree.

Page → module: `brd.pageIds` (page or ancestor) always wins; else title patterns; else the nearest
ancestor's match; minus `brd.excludePageIds`. Limitation: the v1 child-page API does not list Cloud
**folders**.

## Generation briefs

`src/core/generation/module-context.ts` builds, per module:

- endpoints from the spec (`modulesForOperation`), with flattened request/response fields;
- documented responses (`src/core/swagger/responses.ts`): codes from examples, else the schema enum of
  `errorCodeField`, else description lines like `` `1234` Text — when ``;
- BRD pages per endpoint, scored: section number named in the operation description (100), mentions
  of `METHOD /path` (10 each), path mentions (1 each); top 6;
- a static scan of the specs (`spec-scan.ts`) with two views: **coverage** (`subjects`: the endpoint of
  the enclosing `test.describe('METHOD /path')`; API tests without one fall back to their own calls;
  E2E flows cover nothing) and **impact** (`endpoints`: every `api.<method>(path|CONST)` call in the
  test body plus helper calls in the file). `generate` uses coverage; `update` uses impact.

`scripts/lib/cli-args.ts` rebuilds flags that npm swallowed when PowerShell 5.1 dropped the `--`
(npm sets `npm_config_<flag>=true` and passes the values on as plain arguments).

`brief.ts` renders `README.md`, `endpoints/NN-*.md` and `context.json`. `state.ts` keeps
`tests/generation-state.json`; `npm run update` gathers every diff newer than a module's `lastDiff`.

`src/core/generation/pending.ts` (shared by `update` and `sync`): pending diffs per module, merged
changes per endpoint, tests and profile code touching an endpoint. Endpoints in a diff are given
to modules with the **current** profile (from their tags and path), not the modules stored in the
diff, so an endpoint mapped later by `modules:apply` lands in its module.

## Triage (`src/runner/triage.ts`)

`classifyFailure` reads the error message (our matchers put `METHOD url` and
`response <status>: <body>` in it) and the test's `requirement` annotations, and applies ordered
rules. Environment first: OTP mail, network, interrupted. Then leak, then by the status received:
429, 502–504 (a likely bug, like any 5xx), other 5xx; error expected but success received (a BRD ref makes it a likely bug); success
expected but 401/403/404/409/412/428/400 received; a different error. Then app-code mismatches,
timing, code errors and value mismatches. `classifySkip` maps the skip/fixme reasons the fixtures
write (`requires env:`, `role … not configured`, prod, mailbox, `conflict:`) to a fix. Tests that
were not run, while session-setup failed, are blamed on the login.
`src/runner/triage-reporter.ts` (in `playwright.config.ts`) feeds it every test's last result and
writes `reports/triage.md` / `triage.json`. `scripts/triage.ts` does the same from
`reports/results.json`. A new failure pattern: add a rule in `classifyFailure`, before the generic
fallbacks.

## Jira raising (`src/runner/jira-raise.ts`, `src/core/jira/client.ts`)

`triage()` gives each failure and each `fixme` a fingerprint: `apitest-` + sha1(test ID or file,
category) cut to 10 characters. `candidates()` picks the failures whose verdict is in `JIRA_RAISE`
and the conflict fixmes, ordered likely bug, conflict, needs review. For each one, `raiseToJira()`
searches for an unresolved issue with that label (`/rest/api/3/search/jql`, or
`/rest/api/2/search` on Data Center). If one exists, it reports it (or comments on it). If not,
it creates an issue (REST v2, wiki markup), at most `JIRA_MAX_ISSUES_PER_RUN` per run.
`redact()` blanks the values of secret-looking env vars (`*PASSWORD*`, `*TOKEN*`, `*USERNAME*`,
`*_EMAIL`, ...), JWTs and Bearer/Basic values, and the password/OTP/token fields of JSON bodies.
`raiseToJira()` never throws. The triage reporter awaits it in `onEnd` (not for interrupted runs);
`scripts/jira-raise.ts` runs it from `reports/triage.json`. Results go to `reports/jira.json`.

Held failures: `classifyFailure()` sets `failure.held` for likely-bug / needs-review results whose category is in `HELD_CATEGORIES` (`timeout`, `performance`, `not found`: the advice is "re-run first"). `candidates()` skips them unless the user names them (`--test`, `Selection.only`) or passes `--include-held`; for an older `triage.json` without the flag the category decides. `raiseToJira()` prints them with `raiseCommand()`, and the mail lists them (with `MAIL_NOTIFY=raised` a held failure alone also sends the mail).

`scripts/jira-bugs.ts` (`npm run jira:bugs`) lists them back, read-only: `JiraClient.search()` (paged; `/rest/api/3/search/jql` with `nextPageToken`, else v2 with `startAt`) for `project = KEY AND labels in (JIRA_LABELS)`, plus `--open` / `--module` / `--since` clauses. Module, verdict and test ID come from the `module-*` / `verdict-*` labels and the `[API test] <ID>` summary; keys found in `reports/jira.json` are marked as from the last run.

## Run summary mail (`src/runner/notify-mail.ts`)

After `raiseToJira()`, the triage reporter calls `notifyRun(report, { mode, results })`.
`shouldSend()` applies `MAIL_NOTIFY`: `raised` = any raised / open / would-raise result,
`failures` = also any failed test, `always`. `buildRunMail()` groups the Jira results by module
(taken from the test's folder) and renders a subject, plain text and HTML (escaped). The mail goes
out through nodemailer (SMTP) or Microsoft Graph (`sendGraph()`: client-credentials token, then
`POST /users/{sender}/sendMail`). `mailEnv()`: recipient and sender default to `CONFLUENCE_EMAIL`;
`transport` is `graph` when `MAIL_GRAPH_*` is set; SMTP defaults to `smtp.office365.com:587`
STARTTLS with the sender as user, or, when the sender is `IMAP_USER`, to
`smtp.<IMAP_HOST minus imap.>:465` with `IMAP_PASSWORD`. `explain()` turns Microsoft's usual
refusals (5.7.139 SMTP AUTH disabled, SendAsDenied, Graph access denied) into what to do.
It never throws into the run. `scripts/notify.ts`: `--test`, `--preview`, or re-send from
`reports/triage.json` + `reports/jira.json` (only if `jira.json` is from the same run).

## Logging (`src/core/log/logger.ts`, `src/core/log/redact.ts`)

`getLogger('<Class>')` returns `debug/info/warn/error`. A line is
`dd-MM-yyyy HH:mm [thread] LEVEL Class : message (file:line)`: the thread is
`worker-<TEST_WORKER_INDEX>` in a Playwright worker, else `main`; `file:line` is the first stack
frame outside the logger. Further lines of a message are indented. Every message goes through
`redact()` (also used for Jira issues): values of secret-looking env variables, JWTs, Bearer/Basic
credentials and password/OTP/token JSON fields become `***`. Lines are appended synchronously
(`fs.appendFileSync`), so workers can share a file; a write error is reported once on stderr and
never fails a run.

File name: `Execution-<dd-MM-yyyy>.log` locally (recomputed per line, so a run past midnight
continues in the new day's file). On CI (`CI`, `GITHUB_ACTIONS`, ... set) `initLogging()` fixes one
name per run, `Execution-<date>_run-<CI run id>` (or `_<HH-mm-ss>`), in `LOG_FILE_NAME`;
`playwright.config.ts` calls it in the main process before the workers start, and they inherit the
variable. Locally, `initLogging()` also deletes files older than `LOG_RETENTION_DAYS`.

Who logs: `ApiClient.fetch()` (INFO per exchange, DEBUG headers and bodies cut at `LOG_BODY_MAX`,
WARN on retry), the session manager (its old `DEBUG_AUTH` trace is now DEBUG lines; `DEBUG_AUTH=1`
still echoes them to stderr), `OtpReader` / the IMAP provider, the `_ctx` fixture (`START` / `END`
per test), the triage reporter (`RUN START` / `RUN END`, worker stderr, runner errors), Jira raising
and the mail summary (addresses are left out of the log).

## `sync` (`scripts/sync.ts`)

Runs `fetch-swagger.ts` and `fetch-brd.ts` as child processes (skipped with `--offline`), then per
module: no tests and no `generatedAt` → **setup** (mode `new`); otherwise endpoints with no test
as subject, minus those a pending diff added → **setup** (mode `uncovered`, brief `--uncovered`), and
pending diffs → added endpoints still
in the spec, plus changed/removed endpoints that a test or profile code uses. A module with only
added endpoints gets action `generate` (brief with `--endpoint`), any update → `update` (its brief
includes the added ones). Skill: added + updates → `sync-tests`, added → `generate-tests`,
updates → `update-tests`, else setup modules or unmapped endpoints → `setup-tests`. Modules whose
pending diffs touch nothing used are recorded (`lastDiff`) unless endpoints are unmapped. BRD
changes come from comparing page versions in `data/brd/index.json` before and after the fetch.
Output: `.gen/sync/PLAN.md`, `plan.json`, `PROMPT.txt`; the prompt is copied with `clip`/`pbcopy`.
Procedures: `prompts/sync.md`, `prompts/setup.md`.

---

## Session manager (`src/core/auth/session-manager.ts`)

- **Cache:** memory + `runtime/session.json`, keyed by a hash of base URL, profile, role and username,
  so a token is never sent to another environment or used for another role.
- **Expiry:** what the flow returns (`expiresAt`, else `expiresInSeconds`), else the JWT `exp`, else
  `auth.session.ttlMinutes`. Renewed `SESSION_EXPIRY_SKEW_SECONDS` early. Recent MFA is capped at
  `maxAgeMinutes` and at the session's expiry.
- **One login per role:** per-role file locks; parallel workers wait for one login (one OTP email).
- **Expired session:** an answer matching `auth.session.expiredWhen` (`401` + `"1020"`) drops the
  token, logs in again and retries once. Other 401s are normal answers.
- **Stale MFA:** an answer matching `freshToken.staleWhen` (`403` + `"2009"`) runs step-up and retries
  once. `mode: 'session-mfa'`: step-up re-confirms the same token; `mode: 'token'`: the flow returns a
  separate token.

## OTP (`src/core/auth/otp.ts`)

- Each capture takes `runtime/auth-flow.lock` (re-entrant per process; refreshed by a heartbeat while
  held, so only a dead process's lock counts as stale), snapshots matching emails **before** the
  trigger, then accepts only a new, unconsumed email; the code is extracted with `OTP_REGEX`, the
  email marked read and recorded in `runtime/otp-consumed.json`.
- The `auth` project holds the same lock for each whole test, so auth tests never overlap other logins.
- Late emails: a successful request to an `auth.otpTriggers` endpoint outside `otp.read()`, or a
  capture released before reading, is recorded in `runtime/otp-pending.json` (`label`, `sentAt`,
  `recipient`). The next capture first waits for a matching unread email sent after
  `sentAt - 5 min` and sets it aside (gives up after `OTP_WAIT_TIMEOUT_SECONDS`).
- `OTP_SUBJECT_FILTER` alternatives (`a|b`) become an IMAP `OR` search.
- `describeImapError` surfaces the server's response text; `npm run otp:check` stages every step.

## Local-only guard

`fetch:swagger`, `fetch:brd`, `modules:*`, `generate` and `update` call `assertLocalOnly()`
(`scripts/lib/ci-guard.ts`) and exit with code 2 when a CI marker is set (`CI`, `GITHUB_ACTIONS`,
`GITLAB_CI`, `TF_BUILD`, `JENKINS_URL`, ...). Never remove it.
