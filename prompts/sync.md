# Apply a sync plan (after a deployment)

`npm run sync` fetched the live spec and the BRD, compared the spec with the previous one and wrote
`.gen/sync/PLAN.md` (and `plan.json`). This procedure applies the plan's **spec changes**: tests
for added endpoints, updates for changed and removed ones. The skills `/generate-tests`,
`/update-tests` and `/sync-tests` all use it when their prompt names `.gen/sync/PLAN.md`; they
differ only in what the plan holds (added only, changed/removed only, or both).
Modules without any tests are not part of it: that is `prompts/setup.md` (`/setup-tests`).

CLAUDE.md's rules always apply. New tests follow `prompts/generate.md` (sections 2–4); changed and
removed endpoints follow `prompts/update.md` (sections 2–3).

## 0. Check the plan is current

Read `.gen/sync/PLAN.md`. Its spec sha must equal `current.sha` in `data/swagger/state.json`. If it
does not (or the plan is missing), run `npm run sync -- --offline` and read the new plan. The
sources are fresh: do **not** run `fetch:swagger` / `fetch:brd` again unless the plan is more than a
day old.

## 1. Endpoints no module owns yet

If the plan lists "Endpoints no module owns yet", place them before anything else. Modules come
from the profile (one per Swagger tag or path prefix), so place them through the profile, never by
just writing a spec into some folder:

```
npm run modules:suggest      # shows the modules it would add or extend, and the BRD pages for them
npm run modules:apply        # writes the profile (the user approves this command)
npm run sync -- --offline    # rebuild the plan with the new mapping
```

Check the suggestion first: an endpoint whose tag is new but which clearly belongs to an existing
module's resource (same path prefix, the BRD describes it there) goes into that module (add the tag
or path prefix to the module's `swagger` in the profile) instead of a new one-endpoint module. Say
in the report where each endpoint went and why. Endpoints that end up in a module with no tests
are handled by `/setup-tests`, not here.

## 2. Per module, in the plan's order

Each module section names its `action` and the command for its brief.

**`update`** (the module has changed or removed endpoints; added ones are in the same brief):

1. `npm run update -- <module>` → `.gen/<module>/UPDATE.md` + endpoint briefs.
2. Follow `prompts/update.md` sections 2 and 3 (read, apply per endpoint). ADDED endpoints get new
   tests as in `prompts/generate.md` sections 2–4.

**`generate`** (only added endpoints):

1. Run the plan's command: `npm run generate -- <module> --endpoint "METHOD /path" ...`.
2. Follow `prompts/generate.md` sections 2–4 for those endpoints.

For both:

- **Coverage of each added endpoint:** the positive case the BRD describes, one validation case per
  kind of rule, every documented business error the test can trigger with its own data, and the
  no-token auth case (generate rules, section 3).
- **E2E:** read the module's flow pages. If an added endpoint is a step of a flow the BRD
  describes (create → approve → ..., a new state change), add that flow, or extend the existing E2E
  test of that flow, in `tests/e2e/<module>/`. A changed endpoint used inside an E2E flow: update
  that step.
- **BRD pages changed** (listed per module): re-read them. A rule that changed and that an existing
  test asserts is updated like a spec change; a rule that now contradicts the spec is a conflict
  (`test.fixme(true, 'conflict: ...')`), never a silent change.
- Then verify and record, before the next module:

  ```
  npm run verify
  npm run update -- <module> --done      # action update
  npm run generate -- <module> --done    # action generate
  ```

A module with many changes: work in batches of a few endpoints, verifying each batch.

Never touch tests of endpoints the plan does not list, never weaken an assertion to fit the new
spec, and do not run the tests against an environment unless the user asks.

## 3. Report (in chat)

Per module: added endpoints and the tests written (IDs, positive / negative / e2e), changed or
removed endpoints and the tests changed or deleted (IDs), where unmapped endpoints were placed,
BRD changes acted on, gaps (contract-only tests), conflicts (`test.fixme` with BRD section and spec
location), and open questions for the API team. Then:

- modules still without tests (the plan's "Modules without tests"): suggest `/setup-tests`;
- `npx playwright test tests/api/<module> tests/e2e/<module>` against dev when the user wants, then
  commit (specs + `tests/generation-state.json`).
