---
name: update-tests
description: Update existing Playwright API tests after the OpenAPI spec changed (Swagger diff): adjust or retire only the tests of endpoints that were changed or removed, across the modules in the sync plan (prompt from npm run sync) or for one module. Use when the user asks to update tests, sync tests with the spec, handle a Swagger change, or pastes an /update-tests prompt from npm run sync.
argument-hint: [<module>] [--diff <diff-file>]  |  plan text from npm run sync
---

Update tests for: $ARGUMENTS

- **The arguments mention `.gen/sync/PLAN.md`** (the prompt printed by `npm run sync`): update every
  module in the plan. Follow `prompts/sync.md` exactly, from section 0 to section 3.
- **A module is given:** follow `prompts/update.md` exactly, from step 1 to step 5 (report).
- **Nothing given:** run `npm run sync`, then use the plan it writes as above.

Read the procedure now; do not work from memory of it.
