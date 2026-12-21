# 7. Troubleshooting

Problems we have actually met, and how to fix them. Look for the message you see.

---

## Login and OTP

### `getaddrinfo ENOTFOUND imap.example.com`
`IMAP_HOST` still has the example value. Set your mail server, e.g. `imap.gmail.com`.

### `connect/login to ... failed` or `opening folder IMAP_MAILBOX=... failed`
Run `npm run otp:check`. It tests the mailbox step by step and shows the server's real answer.
Common causes:
- **`IMAP_MAILBOX` is the email address.** It must be the **folder name**: `INBOX`.
- **Wrong password.** Gmail needs an **app password** (Google account → Security → App passwords),
  not the normal password, and IMAP must be enabled in Gmail settings.

### `OTP for "..." not received within 90s`
The email never matched the filters. Run `npm run otp:check` and look at step 5 (last 15 emails):
- Your OTP emails are listed **without** `*` → the filters don't match them. Fix `OTP_SUBJECT_FILTER`
  (list each subject, separated by `|`) or `OTP_FROM_FILTER`.
- Login works but **step-up** times out → the step-up email has a different subject. Add it with `|`.
- No email at all → the API didn't send one, or it goes to another address (check `<ROLE>_EMAIL`).

### Login fails with `401 / 1001`
Wrong username or password for that role. **Stop and fix `.env` before retrying:** 3 wrong passwords
lock the account for 30 minutes (`423 / 1113`). A password reset or an admin unlock clears the lock.

### Login fails with `403 / 0005`
The `Origin` header is missing or not trusted. Set `API_ORIGIN` to the web-app address the API trusts.

### A test fails with `401 / 1004` (wrong OTP), but the code looked right
An older OTP email arrived late and was taken instead. The framework guards against this, but a test
written by hand might send an OTP-triggering request **without** `otp.read(...)`. Wrap it in
`otp.read`. See [3. Writing tests](3-writing-tests.md#requests-that-send-an-otp-email).

### `Timed out waiting for auth-flow.lock`
Another test run (or a crashed one) holds the login lock. If no other run is active, delete
`runtime/auth-flow.lock`. A lock left by a crashed run also clears itself after a few minutes.

### Everything logs in again on every run
Normal when the sessions expired (24 h) or `BASE_API_URL`, the profile or a username changed. To
check: `npx tsx scripts/refresh-session.ts --status`.

---

## Running tests

### Many tests are "skipped"
Read the reason in the report. See
[5. Running tests](5-running-tests-and-reports.md#why-are-some-tests-skipped).

### `npm run x -- --flag` ignores the flag (Windows)
Windows PowerShell 5.1 drops a bare `--`. Use `npm run x -- -- --flag`, or run the script directly:
`npx tsx scripts/<name>.ts --flag`. (`npm run generate` and `npm run update` handle this themselves.)

### `unexpected argument(s): ...`
`generate` / `update` got an argument they don't know. Check the spelling of the options
(`--endpoint`, `--uncovered`, `--done`, `--diff`) and put the endpoint in quotes: `--endpoint "POST /api/v1/x"`.

### `npm run verify` says "not in the current spec"
The test calls an endpoint that `data/swagger/current.json` doesn't have: the endpoint was renamed or
removed, or the path in the test has a typo. Run `npm run fetch:swagger`, then `/update-tests <module>`.

### `npm run verify` errors
| Error | Fix |
|---|---|
| `title must start with a test ID` | start the title with e.g. `USERS-API-007 ` |
| `duplicate test ID` | use the next free ID (`npm run generate -- <module>` shows it) |
| `folder "x" is not a module` | move the file to `tests/api/<module>/`, a module from the profile |
| `role "x" is not in the app profile` | use one of `super-admin`, `sales-head`, `sales-manager`, `sales-executive` |
| `import ... from the fixtures file` | import from `'../../fixtures'`, not `@playwright/test` |
| `do not read process.env in specs` | use `requireEnv('NAME')` or the `user` fixture |

---

## Fetching sources

### `SWAGGER_URL returned HTML, not a spec`
The URL points at the Swagger **UI page**. Use the raw document, e.g. `/v3/api-docs` or `/swagger.json`.

### `Cannot read root page ... from CONFLUENCE_PARENT_PAGE_ID`
Wrong page ID, or your Confluence user can't see the page. Open the page in the browser; the ID is the
number in its URL.

### Some BRD pages are missing
- The page is under a skipped page: `fetch:brd` prints `skipped ... title matches ...`. Change
  `brdTree.excludeTitlePatterns` in the profile if that was wrong.
- The page is deeper than `brdTree.maxDepth` (10 levels).
- The page sits in a Confluence Cloud **folder**: folders are not supported yet (the fetch uses the v1
  API). Tell the team.

### A BRD page shows as "unmapped"
It isn't linked to a module. Run `npm run modules:apply`, or add its ID to a module's `brd.pageIds`
in the profile. General pages (error codes, overviews) can stay unmapped.

---

## Generation

### `spec last checked 25 h ago` warning
Just a reminder. Claude fetches fresh sources before generating anyway.

### Claude wrote a test that fails
Find out who is wrong (API, test or BRD): see
[4. Generating tests](4-generating-tests-with-claude.md#what-you-should-check-after-generation).
Never make it pass by weakening its check.

---

## Still stuck?

- Read the execution log `logs/Execution-<dd-MM-yyyy>.log`: search the test's ID and read from its
  `START` to its `END` line (requests, logins, OTP waits, the error).
- Run with `DEBUG_AUTH=1` for login, session and lock details in the console too.
- Open the failing test in the HTML report and read its `steps.json`.
- Ask Claude Code: paste the error and say which command you ran.
