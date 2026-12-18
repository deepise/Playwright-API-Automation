# 1. Getting started

This page takes you from a fresh copy of the repository to a first green test run.
It takes about 30 minutes. You need the values for your `.env` file. Ask your team lead for them.

---

## Step 1: Install

You need **Node.js 20 or newer** and **Git**.

```bash
npm install
```

API tests do not use a browser, so you do **not** need `npx playwright install`.

---

## Step 2: Create your `.env` file

```bash
cp .env.example .env
```

Open `.env` and fill it in. Every variable is explained in `.env.example`, and the full list is in
[6. Configuration](6-configuration.md). The groups are:

| Group | What you put there | Needed for |
|---|---|---|
| General | `ENV=dev`, `APP_PROFILE=banking`, `BASE_API_URL` (the API address) | everything |
| `API_ORIGIN` | the web-app address the API trusts (sent as the `Origin` header) | every test run |
| Test users | `<ROLE>_USERNAME`, `<ROLE>_PASSWORD`, `<ROLE>_EMAIL` for each role | every test run |
| OTP mailbox | `IMAP_HOST`, `IMAP_USER`, `IMAP_PASSWORD`, `IMAP_MAILBOX=INBOX`, `OTP_*` filters | every test run (login needs the emailed code) |
| Swagger | `SWAGGER_URL` | fetching the API spec (only when you generate tests) |
| Confluence | `CONFLUENCE_*` | fetching the BRD (only when you generate tests) |

> `.env` holds passwords. It is never committed (it is in `.gitignore`) and Claude never reads it.

The four roles and their variable prefixes:

| Role | Prefix |
|---|---|
| SuperAdmin | `SUPER_ADMIN_` |
| SalesHead | `SALES_HEAD_` |
| Sales Manager | `SALES_MANAGER_` |
| Sales Executive | `SALES_EXECUTIVE_` |

A role you leave empty is fine: its tests are just **skipped**, with a message naming the missing variables.

---

## Step 3: Check the configuration

```bash
npm run config:check
```

It shows each group as `OK` or lists what is missing. It prints variable **names** only, never values.

---

## Step 4: Check the OTP mailbox

Every login sends a one-time code (OTP) by email. The framework reads it from the mailbox in `IMAP_*`.
Check that it can:

```bash
npm run otp:check
```

It goes step by step and stops at the first problem:

1. connect and log in to the mail server
2. list the folders
3. open the folder in `IMAP_MAILBOX` (normally `INBOX`)
4. count the emails that match your filters (`OTP_FROM_FILTER`, `OTP_SUBJECT_FILTER`), per role
5. show the last 15 emails with digits masked, with `*` on the ones the filters match

If step 5 shows your OTP emails without a `*`, fix `OTP_SUBJECT_FILTER` or `OTP_FROM_FILTER`.
Login and step-up emails have different subjects: list both, separated by `|`.

---

## Step 5: Log in every role once

```bash
npx tsx scripts/refresh-session.ts --all-roles
```

For each role this runs the real login: username and password, then the OTP from the email, then
verify. You should see one `OK` line per configured role. The sessions are saved in
`runtime/session.json` and reused by later runs.

> **Careful:** 3 wrong passwords lock an account for 30 minutes. If a role fails with
> `401 / 1001` (wrong credentials), fix its password in `.env` **before** trying again.

---

## Step 6: Run the auth tests

```bash
npm run test:auth
```

Expected result: about **29 passed, 3 skipped**. The 3 skipped tests need extra users or tokens that
are optional (see [5. Running tests](5-running-tests-and-reports.md#why-are-some-tests-skipped)).

Open the report:

```bash
npm run report:open
```

---

## Step 7: Check everything offline

```bash
npm run verify
```

This type-checks the code and checks every test file (IDs, tags, folders, roles). It does not call the
API. Run it before every commit.

---

## Done. What next?

- Read [2. How it works](2-how-it-works.md) for the big picture.
- Generate tests for a module with Claude Code: [4. Generating tests](4-generating-tests-with-claude.md).
- Something went wrong? See [7. Troubleshooting](7-troubleshooting.md).

> **Windows PowerShell 5.1 note:** PowerShell drops a bare `--`, so `npm run x -- --flag` loses
> `--flag`. Write `npm run x -- -- --flag`, or call the script directly: `npx tsx scripts/<name>.ts --flag`.
