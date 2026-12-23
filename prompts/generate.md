# Generate tests for a module

You are writing Playwright API tests (`.spec.ts`) for one module of the app under test. Follow these
steps in order. CLAUDE.md's rules always apply; this file adds the generation procedure.

Input: a module key (e.g. `users`), optionally some endpoints (`--endpoint "POST /x"`) or
`--uncovered` (only endpoints without tests).

## 1. Refresh the sources and build the brief

```
npm run fetch:swagger
npm run fetch:brd
npm run generate -- <module> [--endpoint "METHOD /path" ...] [--uncovered]
```

If a fetch fails, stop and report it: never generate from stale or remembered sources. If
`fetch:swagger` reports a change for this module and the module already has tests, run the update
procedure (`prompts/update.md`) for it first.

The brief is in `.gen/<module>/`:
- `README.md`: endpoints with coverage, roles, the module's BRD pages, the next free test IDs.
- `endpoints/NN-*.md`: per endpoint: parameters, request and response fields with constraints, every
  documented status and app code with *when* it happens, the BRD pages that describe it (ranked; the
  endpoint's own API page first), and existing tests.

## 2. Read, in this order

1. The profile's domain notes and test-data rules (paths in the brief). Domain notes override the BRD
   where they say so.
2. `.gen/<module>/README.md`.
3. For each endpoint: its brief, then its top BRD pages. Read the endpoint's own API page fully
   (rules, validation, error table, examples). Use the screen/flow pages (the module's other pages)
   for E2E flows and for who performs the action (the role).
4. Existing specs of the module, and `tests/api/auth/*.spec.ts` as the style reference.
5. `templates/api.spec.ts.tmpl` and `templates/e2e.spec.ts.tmpl` for the shape.

A large module: work in batches of a few endpoints (`--endpoint`), finishing and verifying each
batch before the next.

## 3. Plan the cases (before writing code)

Write `.gen/<module>/PLAN.md`: per endpoint, a short list of cases, each with its type, the expected
status / app code and its source (BRD section, or "spec only"). If the user asked to review the plan,
stop here and show it.

Per endpoint, choose:

- **Positive:** the main success the BRD describes. Add variants only when the BRD gives them a
  distinct outcome (optional fields that change the result, filters, pagination, sorting).
- **Validation (400):** one test per *kind* of rule, not per field × rule: a missing required field,
  a value breaking a documented constraint (pattern, length, enum, format), an unknown property, a
  documented header rule (e.g. a malformed idempotency key). Pick the field the BRD stresses.
- **Business rules:** every documented error the test can trigger safely with data it creates itself
  (duplicates `409`, wrong state transitions, missing/stale preconditions `428`/`412`,
  not found `404` with a random id). Use the exact status and app code from the brief.
- **Auth:** for authenticated endpoints, one test without a token (`auth: 'none'`) asserting the
  documented `401` code. Public endpoints: no auth test.
- **E2E:** each business flow the module's BRD pages describe end to end (create → read → change →
  deactivate, approval chains, ...), one test per flow, steps as `test.step`.

Do not write tests for: `429`, `500`, `503`, recent-MFA `403` (the framework handles step-up), role
permission `403`s (no permission matrix unless the user asks), or anything the domain notes list as
not testable.

**No requirement, no business assertion.** Behaviour the BRD does not describe gets contract-only
tests (status, documented app code, response shape) with a `notes` annotation saying so, and is
reported as a gap. Never invent a business rule from field names or common sense.

**BRD vs spec conflict:** do not pick a side. Write the test to the BRD, add
`test.fixme(true, 'conflict: BRD <section> says <A>; spec says <B>')` as the test's first line, and
report it. (Values the domain notes mark as confirmed are not conflicts.)

## 4. Write the specs

- Files: `tests/api/<module>/<resource>-<action>.spec.ts` (one endpoint, or one resource's few
  endpoints), `tests/e2e/<module>/<flow>.spec.ts`. Never touch `tests/fixtures.ts`, `src/`,
  `tests/_setup/` or another module's folder.
- One `test.describe('METHOD /path', { tag: '@<module>' }, ...)` per endpoint: the coverage report
  reads that title.
- IDs: start at the next free IDs in the brief, `<PREFIX>-API-nnn` / `<PREFIX>-E2E-nnn`, in order.
  Never reuse or renumber an existing ID.
- Title: `<ID> <behaviour in plain words> (<status> / <code>)` for errors.
- Tags: one type tag (`@positive`, `@negative`, `@e2e`), plus `@regression`; `@smoke` for the main
  success of important endpoints; `@security` for auth, leak and access checks; `@destructive` for
  every test that changes server state (create, update, delete, state changes that succeed); `@slow`
  for tests with long waits.
- `annotation: requirement('BRD <section>')` with the section numbers from the BRD page titles
  (e.g. `3.5.3.5`, `2.8.30`). Contract-only tests: a `notes` annotation instead.
- Role: `test.use({ role: '<key>' })` when the BRD/spec says another role than the default performs
  the action.
- Requests: `api.get/post/put/patch/delete(PATH, { data, params, pathParams, headers })`. Leave
  `auth` at its default except for auth negatives. Never build URLs, tokens or base headers.
- Test data (test-data rules): create what the test needs inside the test (or the describe's
  `beforeAll` for read-only tests that share one fixture). Mark it (`QA ` / `QA_` prefixes), keep to
  the field constraints, use `random.*`. Do not depend on data the test did not create, except
  read-only lists and the logged-in user. Clean up (deactivate/delete) when the API allows it.
- Idempotency keys: `random.uuid()` per request. ETags: read them from a GET of the resource.
- Tests run in parallel: no test may depend on another test's state or order.
- Assertions:
  - errors: `toHaveStatus(n)` + `toHaveAppCode('code')` + `toNotLeak([...secrets sent])`;
  - success: status, then the business outcome the BRD states (values sent are stored/echoed, the
    documented initial status, the changed field), then shape for key fields (`typeof`, formats).
    Never assert `traceId`, timestamps or generated ids by value.
- **Create what is missing; do not skip for it.** A test that needs another record, state or user
  (a second approver, an active member) creates it by chaining the app's own API calls, and cleans it
  up. Never `test.skip` because the environment may not have it, and never take "whoever is there".
  - Users: an address from `mail.address()`, the invitation/activation link with `mail.read(...)`. The
    profile folder has helpers for this app (see the domain notes); extend those, do not copy them.
  - Several roles in one flow: `as('<role>')`, or serial steps. Put clean-up in `afterAll` with
    `as(...)`: it also runs after a failed step, and a hook has the role of the test it serves.
  - A serial chain holds only tests that need each other: an independent check goes outside it, so
    that its failure does not skip the rest.
  - Run tags (`@smoke`, `@security`, `@regression`) in a serial chain: a run by tag takes only the
    tagged steps. A later step must never carry a tag its earlier steps lack, or it runs without
    them and fails on missing data (a false "response shape" bug). Put the tag on the chain's
    `test.describe` instead (`{ tag: ['@<module>', '@smoke'] }`). `npm run verify` checks this.
- Skip only what the API cannot create: `requireEnv('NAME')` for a variable the user can set, or
  `test.skip(true, '<reason>')` as the first line. Never leave a test that fails for a known reason.

## 5. Verify (local, offline)

```
npm run verify
npx playwright test tests/api/<module> tests/e2e/<module> --list
```

Fix every error. Never weaken an assertion to make something pass. Do **not** run the tests against
an environment unless the user asks. When `verify` is clean:

```
npm run generate -- <module> --done
```

## 6. Report (in chat)

1. Files written and test count by type (positive / negative / e2e).
2. Coverage: endpoints covered / total; endpoints skipped and why.
3. Gaps: behaviour with no BRD rule (contract-only tests).
4. Conflicts: each `test.fixme` with the BRD section and the spec location.
5. Assumptions and open questions for the API team (data the tests need, unclear rules).
6. Next: `npx playwright test tests/api/<module> tests/e2e/<module>` against dev when the user wants,
   then commit.
