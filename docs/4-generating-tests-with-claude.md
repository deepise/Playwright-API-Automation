# 4. Generating tests with Claude Code

Claude Code writes and updates the tests for you, from the API spec and the BRD. You ask, review and
commit. This page explains what to type, what Claude does, and what to check.

---

## Before you start (once)

1. Your `.env` has the **Swagger** and **Confluence** groups filled in (`npm run config:check`).
2. The BRD pages are linked to modules:
   ```bash
   npm run fetch:swagger
   npm run fetch:brd
   npm run modules:suggest      # preview, changes nothing
   npm run modules:apply        # writes the mapping into the app profile
   ```
   Do it again when new BRD pages or new Swagger tags appear.
3. Read `config/apps/banking/domain-notes.md`. Claude reads it before every generation. Add facts
   the API team confirms there (for example "the BRD says 10 minutes, but it is really 24 hours").

---

## After a deployment: `npm run sync`

This is the normal way to work. When you hear a deployment is done:

```bash
npm run sync
```

It does three things:

1. **Fetches** the live Swagger spec and the BRD (only changed pages), and compares the spec with
   the previous one.
2. **Works out what the tests need**, per module:
   - modules that have endpoints but **no tests at all** (the very first time, that is every module),
     and endpoints **without tests** in modules that have some (for example modules started by hand);
   - endpoints **added** since the module's tests were last written or updated;
   - endpoints **changed or removed** that some test (or the login flow) uses;
   - endpoints that belong to **no module** yet (a new Swagger tag);
   - BRD pages that changed, per module.
3. **Writes the plan** to `.gen/sync/PLAN.md` and **prints a prompt** to paste into Claude Code in
   VS Code (on Windows it is already on the clipboard). For example:

```
/sync-tests Use the skill .claude/skills/sync-tests/SKILL.md: generate tests for the 2 added
endpoint(s) and update the tests of the 1 changed or removed endpoint(s) (spec 2.2.1 -> 2.3.0) in:
users, tenants. Cover positive, negative and the important E2E flows. Plan: .gen/sync/PLAN.md. ...
```

The prompt starts with the skill that fits what was found:

| Found | Skill | What Claude does |
|---|---|---|
| endpoints without tests: whole modules (first time: all) or the gaps in partly tested modules | `/setup-tests` | tests per module, one module at a time, important modules (login, then records others depend on) first; existing tests stay as they are |
| new endpoints only | `/generate-tests` | tests for the new endpoints: positive, validation, business errors, no-token, E2E flows they join |
| changed / removed endpoints only | `/update-tests` | changes only the tests that use them; retires tests of removed endpoints |
| both | `/sync-tests` | both, module by module |
| nothing | none | prints "Nothing to do" |

**Which module?** You don't decide that. Endpoints go to modules by their Swagger tag (or path), as
set in the app profile. A new endpoint with a new tag belongs to no module yet. Claude then runs
`npm run modules:suggest`, checks it, and runs `npm run modules:apply` (you approve it). The endpoint
joins the right module, or a new module is created, and Claude carries on.

Other things `sync` tells you:
- **Changes no test uses** (for example a changed endpoint that has no tests yet): nothing to update.
  Modules where *every* change is like that are marked up to date, so they don't come back.

Every module Claude finishes is recorded in `tests/generation-state.json`. If Claude stops halfway,
run `npm run sync` again: the new prompt lists only what is left.

`npm run sync -- --offline` builds the plan again without fetching (for example after
`modules:apply`).

---

## What to type

Open Claude Code in the project folder and type one of these. Plain sentences work too.

| You type | What Claude does |
|---|---|
| the prompt `npm run sync` printed | applies the plan (see above) |
| `/setup-tests` | first tests for every module without any (`/setup-tests tenants` for one) |
| `/generate-tests` | lists all modules with how many endpoints they have and how many are tested, then asks which one |
| `/generate-tests users` | writes tests for every endpoint of the `users` module |
| `/generate-tests users --uncovered` | only for endpoints that have no test yet |
| `/generate-tests users --endpoint "POST /api/v1/users/departments"` | only that endpoint (repeat `--endpoint` for more) |
| "generate tests for users, show me the plan first" | stops after the plan so you can check it |
| `/update-tests` | the spec changed: lists the modules affected and asks which one |
| `/update-tests users` | changes only the `users` tests whose endpoints changed |
| "run the users tests" | runs them against your environment (only when you ask) |

**Tip:** start small. Try one endpoint first, look at the result, then do the whole module.

---

## What Claude does when generating

```
1. Refresh     npm run fetch:swagger + npm run fetch:brd          (never works from old copies)
2. Brief       npm run generate -- users  ─►  .gen/users/          (facts per endpoint, see below)
3. Read        domain notes, the brief, the BRD pages for each endpoint
4. Plan        .gen/users/PLAN.md: the list of test cases, each with its source
5. Write       tests/api/users/*.spec.ts, tests/e2e/users/*.spec.ts
6. Check       npm run verify   (offline: no calls to the API)
7. Record      npm run generate -- users --done  ─►  tests/generation-state.json
8. Report      what it wrote, coverage, gaps, conflicts, open questions
```

### The brief (`.gen/<module>/`)

`npm run generate -- <module>` collects the facts Claude needs, so it doesn't have to guess. For
**each endpoint** there is one file with:

- the parameters and the request/response fields, with their rules (required, length, pattern,
  allowed values);
- **every documented answer** with its status, the API's error code and *when* it happens,
  for example `409 / 3014 Department code already exists: the departmentCode is already taken`;
- the **BRD pages** that describe it, best match first (the page whose section number the spec names,
  then pages that mention the endpoint);
- the tests that already cover it, and the next free test IDs.

You can open these files yourself. They are a good way to understand an endpoint. The folder is not
committed.

### The rules Claude follows

The full procedure is in `prompts/generate.md`. The important rules:

- **Business checks only from the BRD.** If the BRD says nothing about something, Claude writes a
  *contract-only* test (status, error code, response shape) and reports it as a **gap**.
- **BRD and spec disagree** → the test follows the BRD and is marked `test.fixme('conflict: ...')`.
  Claude reports it so the team can decide.
- **Domain notes win** over the BRD where they say so (facts confirmed by the API team).
- One test per case, IDs in order, never reused. Tests that change data are tagged `@destructive`.
- Test data is created inside the test and starts with `QA` / `QA_`.
- No tests for `429` (rate limits), `500`, `503`, or "role X may not do Y" (unless you ask).
- Nothing is run against an environment unless you ask.

---

## What you should check after generation

1. **Read Claude's report.** Pay attention to *gaps* (no BRD rule) and *conflicts* (`test.fixme`).
   Send conflicts and open questions to the API team.
2. **Look at a few tests.** Do the titles describe real behaviour? Do the BRD references make sense?
3. **Run them against dev:**
   ```bash
   npx playwright test tests/api/users tests/e2e/users
   npm run report:open
   ```
4. **A test fails?** Find out who is wrong:
   - the **API** is wrong (does not follow the BRD) → report a bug, keep the test;
   - the **test** is wrong (Claude misread something) → ask Claude to fix it, telling it why;
   - the **BRD** is outdated → ask the API team, then add the confirmed fact to the domain notes.
   Never "fix" a test by weakening its check.
5. **Commit** the new specs and `tests/generation-state.json`.

---

## When the API spec changes: what an update does

`npm run sync` (or `npm run fetch:swagger` alone) writes `data/swagger/diff-<time>.json` when the
spec changed. For each module with changes, Claude:

1. runs `npm run update -- <module>`, which writes `.gen/<module>/UPDATE.md`. For each endpoint
   it lists:
   - **added / changed / removed** and every change (field added, now required, type changed, new
     error code, ...), marked *breaking* or not;
   - the tests that use the endpoint, including through helper functions;
   - other code that uses it (for example the login flow in `auth.flows.ts`);
2. changes **only those tests**: adds the new field to request bodies, updates checks, adds tests for
   new endpoints, retires tests for removed endpoints;
3. runs `npm run verify` and `npm run update -- <module> --done`, then reports.

`npm run update` (without a module) shows which modules still have spec changes to apply. It covers
**every** change since the module's last update, not only the latest one.

---

## Useful commands (you can run them yourself)

| Command | What |
|---|---|
| `npm run sync` | after a deployment: fetch, compare, plan, print the prompt |
| `npm run sync -- --offline` | the plan again, without fetching |
| `npm run stats` | endpoints, coverage and tests by type (positive / negative / E2E) per module, with totals |
| `npm run generate` | modules with endpoint counts, coverage and last generation date |
| `npm run generate -- <module>` | write the brief for a module (no tests written) |
| `npm run update` | modules with spec changes not yet applied |
| `npm run update -- <module>` | write the update brief for a module |

These commands work the same in PowerShell and Git Bash: `npm run generate -- users --uncovered`.

**What counts as "covered":** an endpoint is covered when a test is *about* it, meaning the test sits
in a `test.describe('METHOD /path', ...)` block for that endpoint. A test that only calls an endpoint to
prepare or check something (for example a GET after a create) does not make it covered. The brief
lists those calls separately under "Also called by other tests".
