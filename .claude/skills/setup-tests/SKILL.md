---
name: setup-tests
description: Generate Playwright API and E2E tests for every endpoint of the app under test that has none yet, from the sync plan written by npm run sync - modules with no tests at all (a new project, or modules a deployment introduced) and the uncovered endpoints of modules that already have some tests. Use when the user pastes a /setup-tests prompt from npm run sync, or asks to generate the whole test suite or all missing modules.
argument-hint: [<module>...] [plan text from npm run sync]
---

Generate tests for endpoints without any: $ARGUMENTS

Follow `prompts/setup.md` exactly, from section 0 to section 4 (report). Read it now; do not work
from memory of it. If the arguments name modules, do only those; otherwise every module in the
"Endpoints without tests" table of `.gen/sync/PLAN.md`.
