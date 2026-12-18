---
name: generate-tests
description: Generate Playwright API tests (.spec.ts) for endpoints of the app under test from the OpenAPI spec and the Confluence BRD: the endpoints a deployment added (prompt from npm run sync), a module, some of its endpoints, or the ones without tests. Use when the user asks to generate, write or create tests, or pastes a /generate-tests prompt from npm run sync.
argument-hint: <module> [--endpoint "METHOD /path"]... [--uncovered]  |  plan text from npm run sync
---

Generate tests for: $ARGUMENTS

- **The arguments mention `.gen/sync/PLAN.md`** (the prompt printed by `npm run sync`): generate the
  tests for the added endpoints of every module in the plan. Follow `prompts/sync.md` exactly, from
  section 0 to section 3.
- **A module is given:** follow `prompts/generate.md` exactly, from step 1 (fetch fresh sources and
  build the brief) to step 6 (report).
- **Nothing given:** run `npm run generate` (modules with endpoint counts and coverage), show the
  list and ask which module.

Read the procedure now; do not work from memory of it.
