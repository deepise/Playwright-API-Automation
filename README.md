# API Test Framework

A domain-agnostic API test framework. **Generation happens locally** and **CI only executes**:

- **Locally**, Claude Code fetches the live OpenAPI spec and the Confluence BRD, diffs the spec against the last saved copy, and writes or updates Playwright `.spec.ts` API tests from reusable prompt templates.
- **In CI**, Playwright runs the committed specs. Each role logs in once per run and its session is reused by every test; you get an HTML/JSON report and an exit code for gating.

The app under test is described in `config/apps/<APP_PROFILE>/` (here `banking/`, the name of the original example; it now describes the InsightBox API). The core framework never names a domain.

> **Build status:** Phases 1–3 of 5 are done. Commands for later phases exist but print "arrives in Phase N".

| Phase | Delivers | Status |
|---|---|---|
| 1 | Folder structure, env loader, app-profile contract, banking profile, CI guard | ✅ |
| 2 | `fetch:swagger` (fetch, diff, rotate) and `fetch:brd` (recursive, incremental) | ✅ |
| 3 | `.spec.ts` fixtures (`api`, `user`, `otp`, `auth`) and matchers; login / step-up flows (login → email OTP → verify → session; recent MFA); session cache per role; auth test suite | ✅ |
| 4 | Prompts, templates, `generate` / `update` | ⏳ |
| 5 | CI workflow (schedule + manual), reporting polish, scheduled suite | ⏳ |

---

## 1. Setup

```bash
npm install
cp .env.example .env     # then fill in values
npm run config:check     # shows which env groups are configured and validates the app profile
npm run verify           # typecheck + validate:tests (no network)
```

API tests need no browser, so `npx playwright install` is not required.

`config:check` prints variable **names** and problems only, never values. You only need to fill the groups for the commands you use:

| Env group | Needed by |
|---|---|
| runtime (`ENV`, `APP_PROFILE`, `BASE_API_URL`) | everything |
| swagger (`SWAGGER_URL`, …) | `fetch:swagger`: local only |
| confluence (`CONFLUENCE_*`) | `fetch:brd`: local only |
| auth (session cache settings) | test runs, `session:refresh` |
| role users (`<PREFIX>_USERNAME`, `<PREFIX>_PASSWORD`, optional `<PREFIX>_EMAIL`, one set per role in the profile) | test runs, `session:refresh` (a role without them: its tests are skipped) |
| otp (`OTP_SOURCE`, `IMAP_*`, `OTP_*`) | test runs, `session:refresh` (reading the OTP email) |

> **Windows PowerShell 5.1:** it drops a bare `--` before passing arguments to npm, so `npm run x -- --flag` loses `--flag`. Use `npm run x -- -- --flag`, or call the script directly: `npx tsx scripts/refresh-session.ts --fresh`.

## 2. Project structure

```
.env.example                    all variables, documented (copy to .env, gitignored)
config/
  env.ts                        generic env loader, validated per group
  apps/
    banking/                    ← the ONLY app-specific config folder (describes the app under test)
      app.profile.ts            modules, swagger/BRD mapping, roles, auth settings, sensitive endpoints
      auth.flows.ts             login and step-up flows (TypeScript; used for sessions AND tested by the auth specs)
      domain-notes.md           glossary + invariants injected into prompts
      test-data.rules.json      domain test-data rules
src/
  core/
    config/                     app-profile schema + loader, module mapping (generic)
    swagger/                    OpenAPI normaliser, schema flattening, spec diff
    brd/                        Confluence client, storage-format → Markdown
    http/                       ApiClient (auth per role, Origin, retries, masked request log), secret masking
    auth/                       session manager (cache, expiry, locks), flow contract, OTP providers + otp.read()
    net/                        HTTP helper for the fetch scripts
    util/                       random test values
  runner/
    fixtures.ts                 Playwright fixtures: role, user, api, otp, auth
    matchers.ts                 expect(res).toHaveStatus / toHaveAppCode / toNotLeak / toRespondWithin
scripts/                        config-check, otp-check, fetch-swagger, fetch-brd, map-modules, refresh-session, validate-tests, generate/update (Phase 4)
prompts/  templates/            Phase 4
data/
  swagger/                      current.json, previous.json, diff-<ts>.json, state.json (committed)
  brd/                          <page-slug>.md + index.json (committed)
tests/
  fixtures.ts                   what every spec imports: test, expect, random, requireEnv, requirement
  _setup/session.setup.ts       logs every configured role in once per run (or reuses its session)
  api/<module>/*.spec.ts        standalone positive/negative tests
  e2e/<module>/*.spec.ts        multi-step flow tests
runtime/                        session.json, OTP bookkeeping, locks (gitignored)
reports/                        html/, results.json, test-results/ (gitignored)
playwright.config.ts
```

## 3. Fetching sources (local only)

### `npm run fetch:swagger`

1. Downloads `SWAGGER_URL`. JSON or YAML; Swagger 2.0, OpenAPI 3.0 and 3.1 all work. If the URL returns the Swagger UI HTML page instead of the spec, you get a clear error.
2. Sorts keys so that re-ordering alone is never reported as a change, and hashes the result.
3. **Unchanged** (same hash): nothing is rewritten.
4. **Changed:**
   - writes `data/swagger/diff-<timestamp>.json`
   - rotates the files: `history/` ← `previous.json` ← `current.json` ← new spec
   - records `latestDiff` in `state.json`

On the first run it saves a baseline only, because there is nothing to compare against yet.

The diff lists:
- **added** and **removed** endpoints
- **changed** endpoints, with one entry per change: path-parameter renames, added, removed or now-required parameters, request and response fields (added or removed, type or format changes, newly required or optional fields, enum values, constraints), status codes, content types, and security
- a `breaking` flag on each change
- **`affectedModules`**, which maps each module to the endpoints that changed. Update mode (Phase 4) uses it to touch only those tests.

`$ref`, `allOf`, `oneOf`/`anyOf` and recursive schemas are resolved. An endpoint whose path parameter was renamed (`/accounts/{id}` → `/accounts/{accountId}`) is reported as **changed**, not as removed and added.

### `npm run fetch:brd` (add `-- --force` to re-pull everything)

1. Reads each root page in `CONFLUENCE_PARENT_PAGE_ID` and walks all child pages depth-first, in Confluence order, following pagination.
2. Skips pages whose title matches `brdTree.excludeTitlePatterns` in the app profile, together with everything under them, and records them as skipped. It also stops at `brdTree.maxDepth`.
3. **Incremental:** a page body is downloaded again only when its `version.number` changed.
4. Converts each page from Confluence storage format to Markdown: tables, lists, code blocks, info, note and warning panels, statuses, task lists, page links and images. Navigation macros such as the table of contents are dropped.
5. Writes `data/brd/<title-slug>.md` (front-matter plus the body) and `data/brd/index.json` (page ID → title, file, version, parent, ancestors, **modules**).
6. Deletes files for pages that are no longer in the tree and reports them. Git keeps the history.

**How pages map to modules:**
- A page listed in `brd.pageIds`, or with an ancestor listed there, always maps to that module.
- Otherwise its own title is matched against `brd.titlePatterns`.
- If its own title matches nothing, it inherits the modules of its nearest ancestor whose title matched.

### Setting up modules: `npm run modules:suggest` / `modules:apply` / `modules:check`

These read `data/swagger/current.json` and `data/brd/index.json`, so run `fetch:swagger` and `fetch:brd` first. They are local only.

| Command | What it does | Changes files? |
|---|---|---|
| `npm run modules:suggest` | Previews three things. **(1) Modules:** one per Swagger tag, or per path prefix for untagged endpoints; keeps the auth module and modules that already match endpoints. **(2) BRD pages by content:** a page that mentions API paths goes to the module owning them (`brd.pageIds`), and a wrong title match is overruled (`brd.excludePageIds`); parent and overview pages are left alone. **(3) Sensitive endpoints:** every operation whose spec documents `sensitiveEndpointsFromSpec` (here `403` / `2009`, "recent MFA required"). | no |
| `npm run modules:apply` | Writes all three into `app.profile.ts` (backup in `.work/`), runs `fetch:brd` again, then runs the check. Safe to re-run after every `fetch:swagger`/`fetch:brd`; your manual `pageIds`/`excludePageIds` are kept. | yes |
| `npm run modules:check` | Runs `fetch:brd` again and reports: modules with no endpoints, modules with no BRD pages, endpoints in no module, unmapped BRD pages, and `sensitiveEndpoints` that match nothing. | `data/brd/` only |

Typical loop: run `modules:apply`, fix anything it reports by hand in `app.profile.ts` (`titlePatterns`, `pageIds`, nicer keys and titles), then run `modules:check`. Repeat until it says **"Looks right"**. Unmapped general pages such as a glossary or overview are fine.

The command lists every unmapped page so you can add a pattern for it.

> **Limitation:** this uses the Confluence v1 child-page API, which doesn't list Cloud **folders**. If your BRD tree uses folders, the fetch needs switching to the v2 API.

## 4. Writing tests (`.spec.ts`)

Tests are plain Playwright specs: one `test()` per case, in `tests/api/<module>/*.spec.ts` (single endpoint, positive/negative) or `tests/e2e/<module>/*.spec.ts` (multi-step flows). They import everything from [tests/fixtures.ts](tests/fixtures.ts):

```ts
import { test, expect, random, requirement } from '../../fixtures';

test.describe('POST /api/v1/users/departments', () => {
  test.use({ role: 'sales-head' });   // optional: run as this role (default: roles.default)

  test('USERS-API-001 a new department is created',
    { tag: ['@positive', '@regression'], annotation: requirement('BRD 2.8.12') },
    async ({ api }) => {
      const res = await api.post('/api/v1/users/departments', { data: { name: `QA ${random.string(6)}` } });
      await expect(res).toHaveStatus(201);
      expect((await res.json()).data.name).toMatch(/^QA /);
    });

  test('USERS-API-002 a missing name is a validation error (400 / 0001)',
    { tag: ['@negative', '@regression'] },
    async ({ api }) => {
      const res = await api.post('/api/v1/users/departments', { data: {} });
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    });
});
```

**Fixtures** (from [src/runner/fixtures.ts](src/runner/fixtures.ts)):

| Fixture | What it gives you |
|---|---|
| `api` | `api.get/post/put/patch/delete(path, options)`: base URL, `Origin` and the role's login added for you. Returns a Playwright `APIResponse`. |
| `user` | the role's test user: `username`, `password`, `email`, `deviceId`. The test is skipped if that role isn't configured in `.env`. |
| `otp` | `const { response, code } = await otp.read(() => api.post(...))`: sends the request and returns the code from the OTP email it caused |
| `auth` | `auth.login()` / `auth.stepUp()`: run the app's login / step-up flow as a test (used by the auth e2e specs) |
| `role` | option: `test.use({ role: 'sales-manager' })` |

**Request options:** `data` (object = JSON; a string is sent as-is, e.g. malformed JSON), `params` (query), `pathParams` (fills `{name}` in the path), `headers`, `omitHeaders` (e.g. `['Origin']`), `form`, `multipart`, `contentType`, `timeout`, and:
- **`auth`**: `'auto'` by default, which sends the role's session, or the recent-MFA session for endpoints in the profile's `sensitiveEndpoints`. For auth negatives: `'none'`, `'invalid'` (a random token) or `{ token }` (a specific token, e.g. an expired one). `'session'` / `'fresh'` force one.
- **`retry: false`**: turns off the automatic retry. Normally, when the session has expired (`auth.session.expiredWhen`, here `401 / 1020`) the client logs in again and retries once, and when recent MFA is stale (`403 / 2009`) it runs step-up and retries once.

**Matchers** (failure messages show the request and the masked response body):
- `await expect(res).toHaveStatus(200)` or `([400, 401])`
- `await expect(res).toHaveAppCode('1001')` or `(['0001', '1001'])`: the profile's `errorCodeField`, here `appCode`
- `await expect(res).toNotLeak([user.password])`: stack traces and exception text are always checked; add the secrets that were sent
- `await expect(res).toRespondWithin(5000)`

**Helpers:** `random.string(n) | digits(n) | int(a, b) | uuid() | email()`; `requireEnv('LOCKOUT_USERNAME')` returns env values or skips the test; `requirement('BRD 2.8.2')` adds traceability annotations.

**Conventions** (checked by `npm run validate:tests`, offline):
- The title starts with a unique ID: `<MODULE>-API-001`, `<MODULE>-E2E-001`.
- Each test has a type tag (`@positive`, `@negative` or `@e2e`); add `@smoke`, `@regression`, `@security`, `@destructive`, `@scheduled` (also run in the scheduled suite) or `@slow` as they fit. `@slow` is for tests with long waits: they are left out of `test:auth` / `test:ci` and run only with `test:scheduled`.
- Specs live in a folder named after a module of the profile.
- `test.use({ role })` names a role of the profile.
- Specs import from `fixtures`, never from `@playwright/test`. They never read `process.env` (use `requireEnv` or `user`) and never contain tokens.
- Every `api.<method>('/path')` should exist in `data/swagger/current.json` (otherwise a warning).
- To skip or quarantine a test: `test.skip(true, 'reason')` / `test.fixme(true, 'reason')` at the top of the test.

## 5. Authentication: login and step-up are flows

The auth endpoints are **not** configured in `.env`. They are written once, in TypeScript, in [config/apps/banking/auth.flows.ts](config/apps/banking/auth.flows.ts), and the profile's `auth` names them:

| Flow | Steps | Gives |
|---|---|---|
| `login` | `POST /api/v1/identity/login` → OTP from email → `POST /api/v1/identity/mfa/verify` (BRD 2.8.2) | access token (expiry from the response) |
| `stepUp` | `step-up/mfa/challenge` (with session) → OTP from email → `step-up/mfa/verify` (BRD 2.8.28) | recent MFA on the **same** token (15 min) |

Every response in a flow is asserted. The same functions are used in two places:
- **To get sessions:** the session manager runs `login` for a role that has no valid session, and `stepUp` when a sensitive call needs recent MFA. A broken login endpoint therefore fails loudly wherever it happens.
- **As tests:** `AUTH-E2E-001` ([tests/e2e/auth/login.spec.ts](tests/e2e/auth/login.spec.ts)) calls `auth.login()` and `AUTH-E2E-002` ([tests/e2e/auth/step-up.spec.ts](tests/e2e/auth/step-up.spec.ts)) calls `auth.stepUp()`. The negative cases are in [tests/api/auth/](tests/api/auth/) (`AUTH-API-001` to `037`).

**Step-up (`freshToken.mode: 'session-mfa'`).** Here step-up issues **no new token**. It re-confirms the current session.
- Sensitive endpoints, meaning those documenting `403 / 2009` and listed in `sensitiveEndpoints`, are sent with the session token.
- The session manager tracks how long the MFA stays recent. The login MFA counts (`loginCountsAsFresh`), so right after a login no step-up is needed.
- If the server still answers `403 / 2009` (`staleWhen`), the client runs `stepUp` once and retries the request.
- For APIs that issue a separate fresh token, use `mode: 'token'` and return `{ token }` from the flow.

**Every request** gets the profile's `defaultHeaders`, here `Origin: {{env.API_ORIGIN}}`; login, verify and refresh refuse requests without a trusted Origin. A request can drop one with `omitHeaders: ['Origin']`. `user.deviceId` (the `clientDeviceId`) is `<PREFIX>_DEVICE_ID`, or a stable value derived from the role's user.

**Roles.** The app is role-based. `app.profile.ts › roles` lists the roles and a `default` one:

| Role | Key (`test.use({ role })`) | Env vars |
|---|---|---|
| SuperAdmin (default) | `super-admin` | `SUPER_ADMIN_USERNAME`, `SUPER_ADMIN_PASSWORD`, `SUPER_ADMIN_EMAIL` |
| SalesHead | `sales-head` | `SALES_HEAD_*` |
| Sales Manager | `sales-manager` | `SALES_MANAGER_*` |
| Sales Executive | `sales-executive` | `SALES_EXECUTIVE_*` |

- A spec runs as one role, set with `test.use({ role: 'sales-manager' })`. Without it, tests run as the default role.
- The login flow is the same for every role. The `session-setup` project logs **every configured role** in once per run (or reuses its cached session), and every test reuses those sessions.
- All roles share **one** OTP mailbox (`IMAP_*`). When `<PREFIX>_EMAIL` is set, the OTP email must also be addressed to that role, for example `qa+saleshead@…`.
- A role whose username or password isn't set: its tests are **skipped**, with a reason naming the missing variables.
- The report shows each test's role as an annotation.

**How the session manager works** ([src/core/auth/session-manager.ts](src/core/auth/session-manager.ts)):
- **Caching:** tokens are kept in memory and in `runtime/session.json` (gitignored). Each cached token is keyed by a hash of base URL, profile, role and that role's username, so a dev token is never sent to stage and one role's token is never used for another role.
- **Expiry:** taken from the response's expiry value, else the JWT `exp` claim, else the profile's `ttlMinutes`. A new token is obtained `SESSION_EXPIRY_SKEW_SECONDS` early. The fresh token is also capped at `maxAgeMinutes`.
- **One login per role per run:** the `session-setup` project runs once before the `api`/`e2e` projects and gets a session for every configured role. A cached session that is still valid is reused without logging in. A file lock makes parallel workers wait for a single login, so only one OTP email is sent.
- **Fresh tokens / recent MFA:** obtained the first time a sensitive endpoint needs one, then reused until close to expiry. In `session-mfa` mode they only count for the session token they were obtained with.
- **One auth flow at a time:** a new login replaces the user's pending challenge, so every OTP flow, and each test of the `auth` project as a whole, runs under one shared `runtime/auth-flow.lock`. Auth tests and other workers' logins never overlap.
- **Expired or revoked sessions:** if a request gets the profile's `auth.session.expiredWhen` answer (here `401 / 1020`), the token that was sent is dropped, the role logs in again and the request is retried once. Other `401`s (wrong OTP, wrong step-up code, …) are normal answers and are never retried.
- **Auth suite results:** when `AUTH-E2E-001`/`002` pass, their session / recent MFA is cached for the rest of the run too.

**OTP** ([src/core/auth/otp.ts](src/core/auth/otp.ts)):
- `OTP_SOURCE=imap` reads the dedicated mailbox. Just before the request that triggers the OTP, it takes a mailbox lock shared by all workers and records which matching emails are already there.
- It then accepts only a **new** email, extracts the code with `OTP_REGEX`, marks the email as read and records it as consumed. Flows never pick up each other's OTP, and differences between the mail server's clock and the runner's don't matter.
- **Late emails:** an OTP email that was triggered but never read could arrive during the *next* test and be taken as its code. Two guards prevent this:
  - Tests send OTP-triggering requests through `otp.read(...)`, which reads the email even when the test doesn't use the code.
  - Any successful request to one of the profile's `auth.otpTriggers` that no `otp.read` is waiting for, or a test that stops between triggering and reading, is recorded in `runtime/otp-pending.json`. The next OTP flow first waits for that email (up to `OTP_WAIT_TIMEOUT_SECONDS`) and sets it aside.
- `OTP_SUBJECT_FILTER` accepts several subjects separated by `|` when, for example, login and step-up emails have different subjects. `npm run otp:check` lists the last emails (digits masked) and marks those the filters match.
- `OTP_SOURCE=static` uses `OTP_STATIC_VALUE`, for environments with a fixed OTP.

**Test users:** 3 wrong passwords lock an account for 30 minutes (BRD 2.8.2). Wrong-password and lockout tests (`AUTH-API-003`, `AUTH-API-014`) therefore use a **dedicated throwaway user**, `LOCKOUT_USERNAME`/`LOCKOUT_PASSWORD`, and are skipped when it isn't set. No auth test sends a wrong password for a role user. Validation and Origin negatives use random identifiers. Auth tests run one at a time, as the default role.

`DEBUG_AUTH=1` traces cache and lock decisions to stderr. Tokens are never printed.

## 6. Running tests

| Command | What |
|---|---|
| `npm run test:auth` | auth suite only (`auth` project), without `@slow` tests |
| `npm run test:ci` | everything except `@slow`: `session-setup` → `api` + `e2e`, with `auth` alongside |
| `npm run test:scheduled` | `@scheduled` + `@slow` tests, e.g. AUTH-API-027, which waits ~11 min for an OTP to expire |
| `npx playwright test --grep @smoke` | by tag (`@positive`, `@negative`, `@e2e`, `@<module>`, `@<tag>`) |
| `npm run session:refresh` | force a new session now (default role) |
| `npx tsx scripts/refresh-session.ts --role sales-head` / `--all-roles` | the same for one role / for every configured role |
| `npx tsx scripts/refresh-session.ts --fresh` / `--status` | force a new fresh token / show cached token state per role |
| `npx playwright test tests/api/<module>` | one module's tests |
| `npx playwright test --grep USERS-API-001` | one test by ID |

Reports go to `reports/html/` (`npm run report:open`) and `reports/results.json`. Each test has a `steps.json` attachment with every request and response, with secrets masked (env values, tokens, OTPs).

## 7. Adding another app (non-banking)

1. Copy `config/apps/banking/` to `config/apps/<your-app>/`.
2. Edit `app.profile.ts`: modules, roles (an app without roles declares one, e.g. `user`), swagger tags/prefixes, BRD title patterns, `auth` (module, session expiry answer, step-up mode, OTP-triggering endpoints), `errorCodeField`, sensitive endpoints.
3. Rewrite `auth.flows.ts`: a `login` function that returns `{ token, expiresAt? }` and, if the app has step-up, a `stepUp` function.
4. Write that app's auth specs under `tests/e2e/<auth-module>/` and `tests/api/<auth-module>/`.
5. Set `APP_PROFILE=<your-app>` in `.env` and run `npm run config:check && npm run verify`.

No core code changes.

## 8. Local-only vs CI

`fetch:swagger`, `fetch:brd`, `generate` and `update` call `assertLocalOnly()`. They exit with code 2 if they detect a CI marker (`CI`, `GITHUB_ACTIONS`, `GITLAB_CI`, `TF_BUILD`, `JENKINS_URL`, …). CI only runs `test:ci` / `test:scheduled`, which log in with each role's `<PREFIX>_USERNAME`/`_PASSWORD` and read the OTP over IMAP. Both sets of credentials come from CI secrets.

## 9. Commands

| Command | Where | What |
|---|---|---|
| `npm run config:check` | local | validate env groups + app profile |
| `npm run otp:check` | local | check the OTP mailbox step by step (log in, folders, matching mails per role, last emails with digits masked) without calling the API |
| `npm run validate:tests` | both | offline check of all specs (IDs, tags, folders, roles, imports, endpoints in the spec) |
| `npm run fetch:swagger` | local | fetch spec → diff → rotate (`data/swagger/`) |
| `npm run fetch:brd [-- --force]` | local | fetch BRD tree incrementally (`data/brd/`) |
| `npm run modules:suggest` / `modules:apply` / `modules:check` | local | suggest / write / re-check the profile's modules against the spec and BRD |
| `npm run session:refresh` | local / CI | get a new session by running the profile's login flow |
| `npm run test:auth` / `test:ci` | local / CI | run tests |
| `npm run generate -- <module>` / `update -- <module>` | local | Phase 4 |
| `npm run test:scheduled` | CI | Phase 5 |
| `npm run verify` | both | typecheck + `validate:tests` |

## 10. What to type into Claude Code

*(Finalised in Phase 4.)* The prompts will be:

- `generate tests for <module>` (writes `.spec.ts` files)
- `update tests for <module>`
- `run the <module> tests` (local execution only, on request)
