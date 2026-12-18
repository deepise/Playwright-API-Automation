# Generate tests for every endpoint that has none

Covers the "Endpoints without tests" table of `.gen/sync/PLAN.md` (written by `npm run sync`):

- **new**: modules with endpoints but no tests at all (the whole suite on a new project, or a module
  a deployment introduced);
- **uncovered**: modules that already have tests, for their endpoints without any (left out earlier,
  e.g. a module that was started by hand or for a few endpoints only).

Each module is generated with `prompts/generate.md`; this file says in which order and how to keep a
long job on track. CLAUDE.md's rules always apply.

## 0. Sources and plan

If `.gen/sync/PLAN.md` is missing, or its spec sha differs from `current.sha` in
`data/swagger/state.json`, run `npm run sync` (fetches both sources) and read the new plan. Never
generate from sources older than a day.

If the user named modules, do only those. Otherwise take every module in the table.

## 1. Endpoints no module owns yet

As in `prompts/sync.md` section 1: `modules:suggest`, check, `modules:apply`,
`npm run sync -- --offline`. New modules then appear in the table.

## 2. Order

1. The login/auth module first if it is in the table: every other test depends on login.
2. Then modules whose records others reference (organisations, users, reference data)
   before modules that use them, as the BRD and the request fields show (a field like `<x>Id`
   pointing at another module's resource).
3. Then the rest, smallest first, so a slow module does not block many small ones.

Show the order in one line before starting.

## 3. Per module

1. The brief, as the table's command says (sources are fresh, skip the fetch of generate step 1):
   - new: `npm run generate -- <module>`;
   - uncovered: `npm run generate -- <module> --uncovered`. Read the module's existing specs first:
     keep their helpers, file layout and style, never change or renumber their tests, and start at
     the next free IDs from the brief. An E2E flow the existing tests already cover is not repeated.
2. Follow `prompts/generate.md` sections 2–5: read, plan (`.gen/<module>/PLAN.md`), write, verify.
   A module with more than about 8 endpoints: in batches (`--endpoint`), verifying each batch.
3. Cover per endpoint the positive case, one validation case per kind of rule, the documented
   business errors the test can trigger with its own data, and the no-token auth case; per module,
   the business flows of its BRD pages as E2E tests in `tests/e2e/<module>/`.
4. Endpoints that act on the caller's own session or credentials (log out, revoke sessions, change or
   reset the password, MFA enrolment, lock): the role users' sessions are shared by every test
   running in parallel. Run these as a user the test creates itself (`test-users.ts`, `mail`
   fixture), never as a role user. If the API cannot create such a user, `test.skip(true, ...)`
   with the reason, and report it.
5. `npm run verify`, then `npm run generate -- <module> --done`.
6. One line in chat: module, files, tests by type, endpoints covered / total. Then the next module.

Recording each module as it finishes makes the job resumable: if it stops, `/setup-tests` again
(or `npm run sync -- --offline`) lists only the endpoints still without tests.

Do not run the tests against an environment unless the user asks.

## 4. Report (in chat)

1. Per module: files, test count by type (positive / negative / e2e), endpoints covered / total.
2. Endpoints skipped and why; where unmapped endpoints were placed.
3. Gaps: behaviour with no BRD rule (contract-only tests).
4. Conflicts: each `test.fixme` with the BRD section and the spec location.
5. Assumptions and open questions for the API team (test data or users the tests need).
6. Next: `npm run stats` for the totals; run a module against dev
   (`npx playwright test tests/api/<module> tests/e2e/<module>`) when the user wants, then commit
   the specs with `tests/generation-state.json`.
